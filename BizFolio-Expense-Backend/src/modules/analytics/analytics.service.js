import {
  buildDateRangeFilter,
  formatMongoTimezoneOffset,
  getBusinessYear,
} from "../../utils/dateRange.js";
import { paiseToRupees, rupeesToPaise } from "../../utils/money.js";
import { toObjectId } from "../../utils/normalize.js";

/**
 * Analytics & Profit/Loss Service
 * Combines live read-write Expense aggregations with live read-only BizFolio
 * Mandal payment inflows — zero stale copied totals.
 */
export function createAnalyticsService({ ExpenseModel, revenueService, env }) {
  const tzOffsetStr = formatMongoTimezoneOffset(env.BUSINESS_TZ_OFFSET_MINUTES);

  function buildExpenseMatch(ownerId, { seasonYear, from, to } = {}) {
    const match = {
      ownerId: toObjectId(ownerId),
      isDeleted: false,
    };
    if (seasonYear) match.seasonYear = seasonYear;
    const dateRange = buildDateRangeFilter(from, to, env.BUSINESS_TZ_OFFSET_MINUTES);
    if (dateRange) match.expenseDate = dateRange;
    return match;
  }

  /**
   * Primary Dashboard P&L endpoint.
   * Reports BOTH:
   *  - Cashflow (Realized) Net P&L = Money Received from Mandals − Money Spent
   *  - Projected Season P&L        = Total Booked Order Value − Money Spent
   */
  async function getProfitLossSummary(ownerId, filters = {}) {
    const effectiveFilters = {
      ...filters,
      seasonYear:
        filters.seasonYear ||
        (!filters.from && !filters.to
          ? getBusinessYear(new Date(), env.BUSINESS_TZ_OFFSET_MINUTES)
          : undefined),
    };

    const match = buildExpenseMatch(ownerId, effectiveFilters);

    const [expenseAgg, revenue, categoryBreakdown] = await Promise.all([
      ExpenseModel.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            totalSpentPaise: { $sum: "$amountPaise" },
            expenseCount: { $sum: 1 },
          },
        },
      ]),
      revenueService.getRevenueSummary(ownerId, effectiveFilters),
      getCategoryBreakdown(ownerId, effectiveFilters),
    ]);

    const expRow = expenseAgg[0] || { totalSpentPaise: 0, expenseCount: 0 };
    const totalSpentPaise = expRow.totalSpentPaise;
    const cashNetPaise = revenue.totalReceivedPaise - totalSpentPaise;
    const projectedNetPaise = revenue.totalBookedValuePaise - totalSpentPaise;

    return {
      currency: env.DEFAULT_CURRENCY,
      filters: {
        seasonYear: effectiveFilters.seasonYear ?? null,
        from: filters.from ?? null,
        to: filters.to ?? null,
      },
      expenses: {
        totalSpent: paiseToRupees(totalSpentPaise),
        expenseCount: expRow.expenseCount,
      },
      revenueFromMandals: {
        totalReceived: revenue.totalReceived,
        paymentCount: revenue.paymentCount,
        totalBookedValue: revenue.totalBookedValue,
        totalPending: revenue.totalPending,
        bookingCount: revenue.bookingCount,
      },
      cashflowPnL: {
        netAmount: paiseToRupees(cashNetPaise),
        status: cashNetPaise > 0 ? "PROFIT" : cashNetPaise < 0 ? "LOSS" : "BREAKEVEN",
        marginPct:
          revenue.totalReceivedPaise > 0
            ? Number(((cashNetPaise / revenue.totalReceivedPaise) * 100).toFixed(2))
            : null,
      },
      projectedSeasonPnL: {
        netAmount: paiseToRupees(projectedNetPaise),
        status:
          projectedNetPaise > 0 ? "PROFIT" : projectedNetPaise < 0 ? "LOSS" : "BREAKEVEN",
        marginPct:
          revenue.totalBookedValuePaise > 0
            ? Number(((projectedNetPaise / revenue.totalBookedValuePaise) * 100).toFixed(2))
            : null,
      },
      topCategories: categoryBreakdown.items.slice(0, 6),
    };
  }

  /**
   * Category-wise expense distribution with exact percentage share.
   */
  async function getCategoryBreakdown(ownerId, filters = {}) {
    const match = buildExpenseMatch(ownerId, filters);

    const rows = await ExpenseModel.aggregate([
      { $match: match },
      {
        $group: {
          _id: "$categoryId",
          categoryName: { $first: "$categoryNameSnapshot" },
          totalPaise: { $sum: "$amountPaise" },
          expenseCount: { $sum: 1 },
          lastExpenseDate: { $max: "$expenseDate" },
        },
      },
      { $sort: { totalPaise: -1, categoryName: 1 } },
    ]);

    const grandTotalPaise = rows.reduce((sum, r) => sum + r.totalPaise, 0);
    const items = rows.map((r) => ({
      categoryId: String(r._id),
      categoryName: r.categoryName,
      totalSpent: paiseToRupees(r.totalPaise),
      expenseCount: r.expenseCount,
      sharePct:
        grandTotalPaise > 0
          ? Number(((r.totalPaise / grandTotalPaise) * 100).toFixed(2))
          : 0,
      lastExpenseDate: r.lastExpenseDate,
    }));

    return {
      totalSpent: paiseToRupees(grandTotalPaise),
      categoryCount: items.length,
      items,
    };
  }

  /**
   * Combined date-wise trend merging daily expenses vs daily mandal payments received.
   */
  async function getDailyTrend(ownerId, filters = {}) {
    const match = buildExpenseMatch(ownerId, filters);

    const [expenseRows, revenueRows] = await Promise.all([
      ExpenseModel.aggregate([
        { $match: match },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$expenseDate",
                timezone: tzOffsetStr,
              },
            },
            spentPaise: { $sum: "$amountPaise" },
            expenseCount: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      revenueService.getDailyRevenueTrend(ownerId, filters),
    ]);

    const dayMap = new Map();
    for (const e of expenseRows) {
      dayMap.set(e._id, {
        date: e._id,
        spentPaise: e.spentPaise,
        expenseCount: e.expenseCount,
        receivedPaise: 0,
        paymentCount: 0,
      });
    }
    for (const r of revenueRows) {
      const cur = dayMap.get(r.date) || {
        date: r.date,
        spentPaise: 0,
        expenseCount: 0,
        receivedPaise: 0,
        paymentCount: 0,
      };
      cur.receivedPaise += r.receivedPaise;
      cur.paymentCount += r.paymentCount;
      dayMap.set(r.date, cur);
    }

    const timeline = Array.from(dayMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => {
        const netPaise = d.receivedPaise - d.spentPaise;
        return {
          date: d.date,
          spent: paiseToRupees(d.spentPaise),
          received: paiseToRupees(d.receivedPaise),
          netCashflow: paiseToRupees(netPaise),
          expenseCount: d.expenseCount,
          paymentCount: d.paymentCount,
        };
      });

    return {
      currency: env.DEFAULT_CURRENCY,
      days: timeline.length,
      timeline,
    };
  }

  /**
   * Year-over-year comparison across every Ganeshotsav season.
   */
  async function getYearlyComparison(ownerId) {
    const ownerOid = toObjectId(ownerId);
    const [expenseYears, revenueYears] = await Promise.all([
      ExpenseModel.aggregate([
        { $match: { ownerId: ownerOid, isDeleted: false } },
        {
          $group: {
            _id: "$seasonYear",
            totalSpentPaise: { $sum: "$amountPaise" },
            expenseCount: { $sum: 1 },
          },
        },
        { $sort: { _id: -1 } },
      ]),
      revenueService.getYearlyRevenueTotals(ownerId),
    ]);

    const yearMap = new Map();
    for (const e of expenseYears) {
      yearMap.set(e._id, {
        year: e._id,
        totalSpentPaise: e.totalSpentPaise,
        expenseCount: e.expenseCount,
        totalReceivedPaise: 0,
        totalBookedValuePaise: 0,
        totalPendingPaise: 0,
        bookingCount: 0,
      });
    }
    for (const r of revenueYears) {
      const cur = yearMap.get(r.year) || {
        year: r.year,
        totalSpentPaise: 0,
        expenseCount: 0,
        totalReceivedPaise: 0,
        totalBookedValuePaise: 0,
        totalPendingPaise: 0,
        bookingCount: 0,
      };
      cur.totalReceivedPaise = rupeesToPaise(r.totalReceived);
      cur.totalBookedValuePaise = rupeesToPaise(r.totalBookedValue);
      cur.totalPendingPaise = rupeesToPaise(r.totalPending);
      cur.bookingCount = r.bookingCount;
      yearMap.set(r.year, cur);
    }

    const years = Array.from(yearMap.values())
      .sort((a, b) => b.year - a.year)
      .map((y) => {
        const cashNetPaise = y.totalReceivedPaise - y.totalSpentPaise;
        const projectedNetPaise = y.totalBookedValuePaise - y.totalSpentPaise;
        return {
          year: y.year,
          expenseCount: y.expenseCount,
          bookingCount: y.bookingCount,
          totalSpent: paiseToRupees(y.totalSpentPaise),
          totalReceived: paiseToRupees(y.totalReceivedPaise),
          totalBookedValue: paiseToRupees(y.totalBookedValuePaise),
          totalPending: paiseToRupees(y.totalPendingPaise),
          cashNetProfitLoss: paiseToRupees(cashNetPaise),
          projectedProfitLoss: paiseToRupees(projectedNetPaise),
        };
      });

    return { currency: env.DEFAULT_CURRENCY, years };
  }

  return {
    getProfitLossSummary,
    getCategoryBreakdown,
    getDailyTrend,
    getYearlyComparison,
    getRevenueByMandal: (ownerId, filters) =>
      revenueService.getRevenueByMandal(ownerId, filters),
  };
}
