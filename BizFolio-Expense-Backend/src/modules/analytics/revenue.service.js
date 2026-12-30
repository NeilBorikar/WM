import { buildDateRangeFilter, formatMongoTimezoneOffset } from "../../utils/dateRange.js";
import { paiseToRupees, roundRupees, rupeesToPaise } from "../../utils/money.js";
import { toObjectId } from "../../utils/normalize.js";

/**
 * BizFolio Revenue Service (STRICT READ-ONLY)
 *
 * Reads live mandal payment inflows directly from BizFolio `bookings.payments[]`
 * (NOT the unused legacy `payments` collection).
 *
 * Handles BizFolio schema nuances cleanly:
 *  - Excludes `status: "cancelled"` bookings.
 *  - Falls back to `payments.createdAt` when `payments.paymentDate` is missing.
 *  - Explicitly casts `vendorId` to ObjectId inside MongoDB aggregations.
 */
export function createRevenueService({ BizFolioBookingModel, BizFolioMandalModel, env }) {
  const tzOffsetStr = formatMongoTimezoneOffset(env.BUSINESS_TZ_OFFSET_MINUTES);

  /**
   * Computes booking-year revenue totals (booked order value, collected, pending)
   * and cashflow payment totals filtered by optional `seasonYear` or `[from, to]`.
   */
  async function getRevenueSummary(ownerId, { seasonYear, from, to } = {}) {
    const ownerOid = toObjectId(ownerId);
    const baseBookingMatch = {
      vendorId: ownerOid,
      status: { $ne: "cancelled" },
    };
    if (seasonYear) baseBookingMatch.year = seasonYear;

    const dateRange = buildDateRangeFilter(from, to, env.BUSINESS_TZ_OFFSET_MINUTES);

    const paymentPipeline = [
      { $match: baseBookingMatch },
      { $unwind: "$payments" },
      {
        $addFields: {
          effectivePaymentDate: {
            $ifNull: ["$payments.paymentDate", "$payments.createdAt"],
          },
        },
      },
      ...(dateRange ? [{ $match: { effectivePaymentDate: dateRange } }] : []),
      {
        $group: {
          _id: null,
          totalReceived: { $sum: { $ifNull: ["$payments.amount", 0] } },
          paymentCount: { $sum: 1 },
        },
      },
    ];

    const bookingPipeline = [
      { $match: baseBookingMatch },
      {
        $group: {
          _id: null,
          bookingCount: { $sum: 1 },
          totalBookedValue: { $sum: { $ifNull: ["$finalPrice", 0] } },
          totalPaidOnBookings: { $sum: { $ifNull: ["$totalPaid", 0] } },
          totalPending: {
            $sum: {
              $cond: [{ $gt: ["$remainingAmount", 0] }, "$remainingAmount", 0],
            },
          },
        },
      },
    ];

    const [paymentAgg, bookingAgg] = await Promise.all([
      BizFolioBookingModel.aggregate(paymentPipeline),
      BizFolioBookingModel.aggregate(bookingPipeline),
    ]);

    const pRow = paymentAgg[0] || { totalReceived: 0, paymentCount: 0 };
    const bRow = bookingAgg[0] || {
      bookingCount: 0,
      totalBookedValue: 0,
      totalPaidOnBookings: 0,
      totalPending: 0,
    };

    const totalReceivedPaise = rupeesToPaise(pRow.totalReceived);
    const totalBookedPaise = rupeesToPaise(bRow.totalBookedValue);
    const totalPendingPaise = rupeesToPaise(bRow.totalPending);

    return {
      totalReceived: paiseToRupees(totalReceivedPaise),
      totalReceivedPaise,
      paymentCount: pRow.paymentCount,
      bookingCount: bRow.bookingCount,
      totalBookedValue: paiseToRupees(totalBookedPaise),
      totalBookedValuePaise: totalBookedPaise,
      totalPaidOnBookings: roundRupees(bRow.totalPaidOnBookings),
      totalPending: paiseToRupees(totalPendingPaise),
      totalPendingPaise,
    };
  }

  /**
   * Returns day-wise cash inflows grouped in the workshop's business timezone.
   */
  async function getDailyRevenueTrend(ownerId, { seasonYear, from, to } = {}) {
    const ownerOid = toObjectId(ownerId);
    const baseBookingMatch = {
      vendorId: ownerOid,
      status: { $ne: "cancelled" },
    };
    if (seasonYear) baseBookingMatch.year = seasonYear;

    const dateRange = buildDateRangeFilter(from, to, env.BUSINESS_TZ_OFFSET_MINUTES);

    const rows = await BizFolioBookingModel.aggregate([
      { $match: baseBookingMatch },
      { $unwind: "$payments" },
      {
        $addFields: {
          effectivePaymentDate: {
            $ifNull: ["$payments.paymentDate", "$payments.createdAt"],
          },
        },
      },
      ...(dateRange ? [{ $match: { effectivePaymentDate: dateRange } }] : []),
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d",
              date: "$effectivePaymentDate",
              timezone: tzOffsetStr,
            },
          },
          amount: { $sum: { $ifNull: ["$payments.amount", 0] } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return rows.map((r) => ({
      date: r._id,
      received: roundRupees(r.amount),
      receivedPaise: rupeesToPaise(r.amount),
      paymentCount: r.count,
    }));
  }

  /**
   * Mandal-wise booking & collected payment breakdown (strictly scoped to owner).
   */
  async function getRevenueByMandal(ownerId, { seasonYear } = {}) {
    const ownerOid = toObjectId(ownerId);
    const match = { vendorId: ownerOid, status: { $ne: "cancelled" } };
    if (seasonYear) match.year = seasonYear;

    const bookings = await BizFolioBookingModel.find(match)
      .select("mandalId year murtiSize finalPrice totalPaid remainingAmount status grade")
      .sort({ year: -1, totalPaid: -1 })
      .lean();

    if (bookings.length === 0) return [];

    const mandalIds = [...new Set(bookings.map((b) => String(b.mandalId)))].map(toObjectId);
    const mandals = await BizFolioMandalModel.find({ _id: { $in: mandalIds } })
      .select("ganpatiTitle mandalName area city")
      .lean();
    const mandalMap = new Map(mandals.map((m) => [String(m._id), m]));

    return bookings.map((b) => {
      const m = mandalMap.get(String(b.mandalId));
      return {
        bookingId: String(b._id),
        mandalId: String(b.mandalId),
        ganpatiTitle: m?.ganpatiTitle ?? "Unknown Mandal",
        mandalName: m?.mandalName ?? null,
        area: m?.area ?? null,
        city: m?.city ?? null,
        year: b.year,
        murtiSize: b.murtiSize ?? null,
        finalPrice: roundRupees(b.finalPrice || 0),
        totalPaid: roundRupees(b.totalPaid || 0),
        remainingAmount: roundRupees(b.remainingAmount || 0),
        status: b.status,
        grade: b.grade ?? null,
      };
    });
  }

  /**
   * Yearly revenue rollup for multi-year season comparisons.
   */
  async function getYearlyRevenueTotals(ownerId) {
    const ownerOid = toObjectId(ownerId);
    const rows = await BizFolioBookingModel.aggregate([
      { $match: { vendorId: ownerOid, status: { $ne: "cancelled" } } },
      {
        $group: {
          _id: "$year",
          bookingCount: { $sum: 1 },
          totalBookedValue: { $sum: { $ifNull: ["$finalPrice", 0] } },
          totalReceived: { $sum: { $ifNull: ["$totalPaid", 0] } },
          totalPending: {
            $sum: {
              $cond: [{ $gt: ["$remainingAmount", 0] }, "$remainingAmount", 0],
            },
          },
        },
      },
      { $sort: { _id: -1 } },
    ]);

    return rows.map((r) => ({
      year: r._id,
      bookingCount: r.bookingCount,
      totalBookedValue: roundRupees(r.totalBookedValue),
      totalReceived: roundRupees(r.totalReceived),
      totalPending: roundRupees(r.totalPending),
    }));
  }

  return {
    getRevenueSummary,
    getDailyRevenueTrend,
    getRevenueByMandal,
    getYearlyRevenueTotals,
  };
}
