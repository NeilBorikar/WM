import React, { useCallback, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { CompositeNavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { fetchPnLSummary } from '../../api/analytics.api';
import { listExpenses } from '../../api/expenses.api';
import { CategoryShareBars } from '../../components/MiniBarChart';
import { ExpenseRow } from '../../components/ExpenseRow';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingState } from '../../components/ui/LoadingState';
import { SeasonPickerStrip } from '../../components/ui/SeasonPickerStrip';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SHADOW, SPACING } from '../../theme/theme';
import { Expense, PnLSummary } from '../../types/domain';
import { AppStackParamList, MainTabParamList } from '../../types/navigation';
import { parseApiError } from '../../utils/errors';
import { formatINR } from '../../utils/format';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'DashboardTab'>,
  NativeStackNavigationProp<AppStackParamList>
>;

export const DashboardScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { user, activeYear, setActiveYear } = useAuth();

  const [pnl, setPnl] = useState<PnLSummary | null>(null);
  const [recent, setRecent] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const [pnlRes, expRes] = await Promise.all([
          fetchPnLSummary({ seasonYear: activeYear }),
          listExpenses({ seasonYear: activeYear, limit: 6, sortOrder: 'desc' }),
        ]);
        setPnl(pnlRes);
        setRecent(expRes.data.items);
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
      loadDashboard(false);
    }, [loadDashboard])
  );

  const cashStatus = pnl?.cashflowPnL.status || 'BREAKEVEN';
  const cashColor =
    cashStatus === 'PROFIT'
      ? '#34D399'
      : cashStatus === 'LOSS'
        ? '#FCA5A5'
        : '#E2E8F0';

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboard(true)}
            colors={[COLORS.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Top Navy Hero Card */}
        <LinearGradient
          colors={[COLORS.primaryDark, COLORS.primary, COLORS.primaryLight]}
          style={styles.hero}
        >
          <View style={styles.heroTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting}>{user?.workshopName || 'Your Workshop'}</Text>
              <Text style={styles.userLine}>
                {user?.name} · {user?.role === 'owner' ? 'Owner' : 'Manager'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.quickAddHeaderBtn}
              onPress={() => navigation.navigate('AddEditExpense', { seasonYear: activeYear })}
            >
              <Ionicons name="add" size={20} color={COLORS.primary} />
              <Text style={styles.quickAddHeaderText}>Add</Text>
            </TouchableOpacity>
          </View>

          <SeasonPickerStrip
            selectedYear={activeYear}
            onSelect={(y) => {
              if (y) setActiveYear(y);
            }}
          />

          <View style={styles.pnlHeroBox}>
            <Text style={styles.pnlLabel}>
              CASHFLOW NET {cashStatus === 'LOSS' ? 'LOSS' : cashStatus === 'PROFIT' ? 'PROFIT' : 'P&L'} ({activeYear})
            </Text>
            <Text style={[styles.pnlAmount, { color: cashColor }]}>
              {pnl ? formatINR(pnl.cashflowPnL.netAmount, { signed: true }) : '₹0'}
            </Text>
            <Text style={styles.pnlFormula}>
              Money Received from Mandals − Money Spent
              {pnl?.cashflowPnL.marginPct !== null && pnl?.cashflowPnL.marginPct !== undefined
                ? ` · ${pnl.cashflowPnL.marginPct}% margin`
                : ''}
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          {errorMsg ? <ErrorBanner message={errorMsg} onRetry={() => loadDashboard(false)} /> : null}

          {loading && !pnl ? (
            <LoadingState label="Syncing live BizFolio revenue & expenses..." />
          ) : pnl ? (
            <>
              {/* Key Financial Metric Cards */}
              <View style={styles.kpiGrid}>
                <Card style={styles.kpiCard}>
                  <View style={[styles.kpiIcon, { backgroundColor: COLORS.profitSoft }]}>
                    <Ionicons name="arrow-down-circle" size={18} color={COLORS.profit} />
                  </View>
                  <Text style={styles.kpiLabel}>Received (Mandals)</Text>
                  <Text style={[styles.kpiVal, { color: COLORS.profit }]}>
                    {formatINR(pnl.revenueFromMandals.totalReceived)}
                  </Text>
                  <Text style={styles.kpiSub}>
                    {pnl.revenueFromMandals.paymentCount} payments
                  </Text>
                </Card>

                <Card style={styles.kpiCard}>
                  <View style={[styles.kpiIcon, { backgroundColor: COLORS.lossSoft }]}>
                    <Ionicons name="arrow-up-circle" size={18} color={COLORS.loss} />
                  </View>
                  <Text style={styles.kpiLabel}>Total Spent</Text>
                  <Text style={[styles.kpiVal, { color: COLORS.loss }]}>
                    {formatINR(pnl.expenses.totalSpent)}
                  </Text>
                  <Text style={styles.kpiSub}>{pnl.expenses.expenseCount} expenses</Text>
                </Card>

                <Card style={styles.kpiCard}>
                  <View style={[styles.kpiIcon, { backgroundColor: COLORS.warningSoft }]}>
                    <Ionicons name="hourglass-outline" size={18} color={COLORS.warning} />
                  </View>
                  <Text style={styles.kpiLabel}>Pending Receivables</Text>
                  <Text style={[styles.kpiVal, { color: COLORS.warning }]}>
                    {formatINR(pnl.revenueFromMandals.totalPending)}
                  </Text>
                  <Text style={styles.kpiSub}>
                    {pnl.revenueFromMandals.bookingCount} bookings
                  </Text>
                </Card>

                <Card style={styles.kpiCard}>
                  <View style={[styles.kpiIcon, { backgroundColor: COLORS.infoSoft }]}>
                    <Ionicons name="trending-up-outline" size={18} color={COLORS.info} />
                  </View>
                  <Text style={styles.kpiLabel}>Projected Season P&amp;L</Text>
                  <Text
                    style={[
                      styles.kpiVal,
                      {
                        color:
                          pnl.projectedSeasonPnL.netAmount >= 0 ? COLORS.profit : COLORS.loss,
                      },
                    ]}
                  >
                    {formatINR(pnl.projectedSeasonPnL.netAmount, { signed: true })}
                  </Text>
                  <Text style={styles.kpiSub}>
                    Booked {formatINR(pnl.revenueFromMandals.totalBookedValue, { compact: true })}
                  </Text>
                </Card>
              </View>

              {/* Top Categories */}
              <SectionHeader
                title="Top Spending Categories"
                actionLabel="View All"
                onAction={() => navigation.navigate('CategoriesTab')}
              />
              <Card>
                {pnl.topCategories.length === 0 ? (
                  <EmptyState
                    icon="pricetags-outline"
                    title="No expenses logged yet"
                    subtitle={`Start adding POP, Colour, Fibre or Labour expenses for ${activeYear}.`}
                    actionLabel="Log First Expense"
                    onAction={() =>
                      navigation.navigate('AddEditExpense', { seasonYear: activeYear })
                    }
                  />
                ) : (
                  <CategoryShareBars items={pnl.topCategories} />
                )}
              </Card>

              {/* Recent Daily Expenses */}
              <SectionHeader
                title="Recent Expenses"
                actionLabel="Full Ledger"
                onAction={() => navigation.navigate('LedgerTab')}
              />
              <Card padded={false} style={{ overflow: 'hidden' }}>
                {recent.length === 0 ? (
                  <EmptyState
                    icon="receipt-outline"
                    title="Ledger is empty"
                    subtitle="Every purchase you log appears here instantly with date-wise grouping."
                  />
                ) : (
                  recent.map((exp) => (
                    <ExpenseRow
                      key={exp.id}
                      expense={exp}
                      onPress={() => navigation.navigate('AddEditExpense', { expense: exp })}
                    />
                  ))
                )}
              </Card>
            </>
          ) : null}
        </View>
      </ScrollView>

      {/* Floating Quick-Add Expense Button */}
      <TouchableOpacity
        activeOpacity={0.88}
        style={styles.fab}
        onPress={() => navigation.navigate('AddEditExpense', { seasonYear: activeYear })}
      >
        <Ionicons name="add" size={28} color={COLORS.textInverse} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { paddingBottom: 96 },
  hero: {
    paddingTop: 52,
    paddingBottom: 22,
    paddingHorizontal: SPACING.lg,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  greeting: {
    fontSize: 21,
    fontWeight: '800',
    color: COLORS.textInverse,
  },
  userLine: {
    fontSize: 13,
    color: '#CBD5E1',
    marginTop: 2,
  },
  quickAddHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
  },
  quickAddHeaderText: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 13,
  },
  pnlHeroBox: {
    marginTop: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  pnlLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#CBD5E1',
    letterSpacing: 0.8,
  },
  pnlAmount: {
    fontSize: 30,
    fontWeight: '800',
    marginTop: 4,
  },
  pnlFormula: {
    fontSize: 12,
    color: '#E2E8F0',
    marginTop: 4,
  },
  body: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kpiCard: {
    flexBasis: '46%',
    flexGrow: 1,
    padding: 13,
  },
  kpiIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  kpiLabel: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  kpiVal: {
    fontSize: 17,
    fontWeight: '800',
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 3,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW.floating,
  },
});
