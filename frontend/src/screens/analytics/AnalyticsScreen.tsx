import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  fetchCategoryBreakdown,
  fetchDailyTrend,
  fetchMandalRevenue,
  fetchPnLSummary,
  fetchYearlyComparison,
} from '../../api/analytics.api';
import { CategoryShareBars, DailyTrendBars } from '../../components/MiniBarChart';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingState } from '../../components/ui/LoadingState';
import { SeasonPickerStrip } from '../../components/ui/SeasonPickerStrip';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SPACING } from '../../theme/theme';
import {
  CategoryBreakdownPayload,
  DailyTrendPayload,
  MandalRevenueItem,
  PnLSummary,
  YearlyComparisonPayload,
} from '../../types/domain';
import { parseApiError } from '../../utils/errors';
import { formatINR } from '../../utils/format';

export const AnalyticsScreen: React.FC = () => {
  const { activeYear, setActiveYear } = useAuth();
  const [pnl, setPnl] = useState<PnLSummary | null>(null);
  const [catBreak, setCatBreak] = useState<CategoryBreakdownPayload | null>(null);
  const [trend, setTrend] = useState<DailyTrendPayload | null>(null);
  const [yearly, setYearly] = useState<YearlyComparisonPayload | null>(null);
  const [mandals, setMandals] = useState<MandalRevenueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const [p, c, t, y, m] = await Promise.all([
          fetchPnLSummary({ seasonYear: activeYear }),
          fetchCategoryBreakdown({ seasonYear: activeYear }),
          fetchDailyTrend({ seasonYear: activeYear }),
          fetchYearlyComparison(),
          fetchMandalRevenue(activeYear),
        ]);
        setPnl(p);
        setCatBreak(c);
        setTrend(t);
        setYearly(y);
        setMandals(m);
      } catch (err) {
        setErrorMsg(parseApiError(err).message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeYear]
  );

  useFocusEffect(
    useCallback(() => {
      loadAnalytics(false);
    }, [loadAnalytics])
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Profit &amp; Loss Analytics</Text>
        <Text style={styles.subtitle}>
          Live combination of Expense logs &amp; BizFolio mandal collections
        </Text>
        <View style={{ marginTop: 8 }}>
          <SeasonPickerStrip
            selectedYear={activeYear}
            onSelect={(y) => {
              if (y) setActiveYear(y);
            }}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadAnalytics(true)}
            colors={[COLORS.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {errorMsg ? <ErrorBanner message={errorMsg} onRetry={() => loadAnalytics(false)} /> : null}

        {loading && !pnl ? (
          <LoadingState label="Crunching live P&L metrics..." />
        ) : (
          <>
            {/* Realized vs Projected P&L Comparison */}
            {pnl ? (
              <View style={styles.pnlRow}>
                <Card style={styles.pnlCard}>
                  <Text style={styles.pnlTag}>REALIZED CASHFLOW</Text>
                  <Text
                    style={[
                      styles.pnlNum,
                      {
                        color:
                          pnl.cashflowPnL.netAmount >= 0 ? COLORS.profit : COLORS.loss,
                      },
                    ]}
                  >
                    {formatINR(pnl.cashflowPnL.netAmount, { signed: true })}
                  </Text>
                  <Text style={styles.pnlHint}>
                    {formatINR(pnl.revenueFromMandals.totalReceived, { compact: true })} in −{' '}
                    {formatINR(pnl.expenses.totalSpent, { compact: true })} out
                  </Text>
                </Card>

                <Card style={styles.pnlCard}>
                  <Text style={styles.pnlTag}>PROJECTED SEASON</Text>
                  <Text
                    style={[
                      styles.pnlNum,
                      {
                        color:
                          pnl.projectedSeasonPnL.netAmount >= 0 ? COLORS.profit : COLORS.loss,
                      },
                    ]}
                  >
                    {formatINR(pnl.projectedSeasonPnL.netAmount, { signed: true })}
                  </Text>
                  <Text style={styles.pnlHint}>
                    {formatINR(pnl.revenueFromMandals.totalBookedValue, { compact: true })} booked
                  </Text>
                </Card>
              </View>
            ) : null}

            {/* Daily Trend */}
            <SectionHeader title="Daily Cashflow (Received vs Spent)" />
            <Card>
              {!trend || trend.timeline.length === 0 ? (
                <EmptyState
                  icon="bar-chart-outline"
                  title="No timeline data yet"
                  subtitle={`Record expenses or mandal payments in ${activeYear} to see daily trends.`}
                />
              ) : (
                <DailyTrendBars timeline={trend.timeline} />
              )}
            </Card>

            {/* Category Breakdown */}
            <SectionHeader title="Category Breakdown" />
            <Card>
              {!catBreak || catBreak.items.length === 0 ? (
                <EmptyState
                  icon="pie-chart-outline"
                  title="No category spend yet"
                  subtitle="Expenses logged this season will be summarized by percentage share here."
                />
              ) : (
                <CategoryShareBars items={catBreak.items} />
              )}
            </Card>

            {/* Year-over-Year Comparison */}
            <SectionHeader title="Year-over-Year Comparison" />
            <Card padded={false} style={{ overflow: 'hidden' }}>
              {!yearly || yearly.years.length === 0 ? (
                <EmptyState
                  icon="calendar-outline"
                  title="No historical seasons yet"
                  subtitle="Compare multiple Ganeshotsav seasons side-by-side here."
                />
              ) : (
                yearly.years.map((yr) => (
                  <View key={yr.year} style={styles.tableRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.yrTitle}>{yr.year}</Text>
                      <Text style={styles.yrSub}>
                        {yr.bookingCount} bookings · {yr.expenseCount} expenses
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text
                        style={[
                          styles.yrNet,
                          {
                            color: yr.cashNetProfitLoss >= 0 ? COLORS.profit : COLORS.loss,
                          },
                        ]}
                      >
                        {formatINR(yr.cashNetProfitLoss, { signed: true })}
                      </Text>
                      <Text style={styles.yrSub}>
                        In {formatINR(yr.totalReceived, { compact: true })} · Out{' '}
                        {formatINR(yr.totalSpent, { compact: true })}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </Card>

            {/* Live Mandal Revenue from BizFolio */}
            <SectionHeader title="Mandal Revenue (Live from BizFolio)" />
            <Card padded={false} style={{ overflow: 'hidden' }}>
              {mandals.length === 0 ? (
                <EmptyState
                  icon="business-outline"
                  title={`No BizFolio bookings for ${activeYear}`}
                  subtitle="Bookings created in BizFolio automatically appear here to compute net profit/loss."
                />
              ) : (
                mandals.map((m) => (
                  <View key={m.bookingId} style={styles.tableRow}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={styles.yrTitle} numberOfLines={1}>
                        {m.ganpatiTitle}
                      </Text>
                      <Text style={styles.yrSub} numberOfLines={1}>
                        {[m.area, m.city, m.murtiSize].filter(Boolean).join(' · ') || `Season ${m.year}`}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.mandalPaid}>{formatINR(m.totalPaid)}</Text>
                      <Text
                        style={[
                          styles.yrSub,
                          { color: m.remainingAmount > 0 ? COLORS.warning : COLORS.profit },
                        ]}
                      >
                        {m.remainingAmount > 0
                          ? `Due ${formatINR(m.remainingAmount)}`
                          : 'Fully Paid'}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    paddingTop: 52,
    paddingBottom: 10,
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 2 },
  scroll: { padding: SPACING.lg, paddingBottom: 36 },
  pnlRow: { flexDirection: 'row', gap: 10 },
  pnlCard: { flex: 1, padding: 14 },
  pnlTag: { fontSize: 10.5, fontWeight: '800', color: COLORS.textMuted, letterSpacing: 0.6 },
  pnlNum: { fontSize: 19, fontWeight: '800', marginTop: 5 },
  pnlHint: { fontSize: 11.5, color: COLORS.textSecondary, marginTop: 3 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  yrTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.text },
  yrSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  yrNet: { fontSize: 14.5, fontWeight: '800' },
  mandalPaid: { fontSize: 14.5, fontWeight: '800', color: COLORS.profit },
});
