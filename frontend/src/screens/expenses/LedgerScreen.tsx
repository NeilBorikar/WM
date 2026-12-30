import React, { useCallback, useState } from 'react';
import {
  Platform,
  RefreshControl,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CompositeNavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import Toast from 'react-native-toast-message';
import { downloadExpensesCsv, listExpenses, restoreExpense } from '../../api/expenses.api';
import { ExpenseRow } from '../../components/ExpenseRow';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingState } from '../../components/ui/LoadingState';
import { SeasonPickerStrip } from '../../components/ui/SeasonPickerStrip';
import { useAuth } from '../../context/AuthContext';
import { COLORS, PAYMENT_MODE_LABELS, RADIUS, SHADOW, SPACING } from '../../theme/theme';
import { Expense, ExpenseDateLogGroup, PaymentMode } from '../../types/domain';
import { AppStackParamList, MainTabParamList } from '../../types/navigation';
import { parseApiError } from '../../utils/errors';
import { formatDateHeading, formatINR } from '../../utils/format';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'LedgerTab'>,
  NativeStackNavigationProp<AppStackParamList>
>;

export const LedgerScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { activeYear, isOwner } = useAuth();

  const [seasonFilter, setSeasonFilter] = useState<number | null>(activeYear);
  const [search, setSearch] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode | undefined>(undefined);
  const [includeDeleted, setIncludeDeleted] = useState(false);

  const [groups, setGroups] = useState<ExpenseDateLogGroup[]>([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [expenseCount, setExpenseCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadLedger = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listExpenses({
          seasonYear: seasonFilter ?? undefined,
          q: search.trim() || undefined,
          paymentMode,
          includeDeleted,
          groupBy: 'date',
          limit: 100,
          sortOrder: 'desc',
        });
        setGroups(res.data.dateLogs || []);
        setTotalSpent(res.data.summary.totalSpent);
        setExpenseCount(res.data.summary.expenseCount);
      } catch (err) {
        setErrorMsg(parseApiError(err).message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [seasonFilter, search, paymentMode, includeDeleted]
  );

  useFocusEffect(
    useCallback(() => {
      loadLedger(false);
    }, [loadLedger])
  );

  const handleRestore = async (exp: Expense) => {
    try {
      await restoreExpense(exp.id);
      Toast.show({ type: 'success', text1: 'Expense restored' });
      loadLedger(true);
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Restore failed', text2: parseApiError(err).message });
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const csv = await downloadExpensesCsv({
        seasonYear: seasonFilter ?? undefined,
        paymentMode,
      });

      if (Platform.OS === 'web') {
        Toast.show({
          type: 'info',
          text1: 'CSV generated',
          text2: `${csv.split('\n').length - 1} rows exported (sharing available on mobile).`,
        });
        return;
      }

      const fileUri = `${FileSystem.documentDirectory}expenses-${seasonFilter || 'all'}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Share Expense Ledger CSV',
        });
      } else {
        Toast.show({ type: 'success', text1: 'Saved CSV', text2: fileUri });
      }
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Export failed', text2: parseApiError(err).message });
    } finally {
      setExporting(false);
    }
  };

  const sections = groups.map((g) => ({
    title: g.date,
    totalSpent: g.totalSpent,
    count: g.count,
    data: g.entries,
  }));

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Daily Ledger</Text>
          <Text style={styles.headerSub}>
            {expenseCount} entries · Total {formatINR(totalSpent)}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.exportBtn}
          onPress={handleExportCsv}
          disabled={exporting}
        >
          <Ionicons name="download-outline" size={16} color={COLORS.primary} />
          <Text style={styles.exportText}>{exporting ? 'Exporting...' : 'CSV'}</Text>
        </TouchableOpacity>
      </View>

      {/* Filters */}
      <View style={styles.filterBox}>
        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => loadLedger(false)}
            placeholder="Search item, category, vendor..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        <SeasonPickerStrip selectedYear={seasonFilter} includeAll onSelect={setSeasonFilter} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeRow}>
          <TouchableOpacity
            onPress={() => setPaymentMode(undefined)}
            style={[styles.chip, !paymentMode && styles.chipActive]}
          >
            <Text style={[styles.chipText, !paymentMode && styles.chipTextActive]}>All Modes</Text>
          </TouchableOpacity>
          {(['cash', 'upi', 'bank', 'credit', 'cheque'] as PaymentMode[]).map((mode) => (
            <TouchableOpacity
              key={mode}
              onPress={() => setPaymentMode(paymentMode === mode ? undefined : mode)}
              style={[styles.chip, paymentMode === mode && styles.chipActive]}
            >
              <Text style={[styles.chipText, paymentMode === mode && styles.chipTextActive]}>
                {PAYMENT_MODE_LABELS[mode].label}
              </Text>
            </TouchableOpacity>
          ))}
          {isOwner ? (
            <TouchableOpacity
              onPress={() => setIncludeDeleted((v) => !v)}
              style={[styles.chip, includeDeleted && styles.chipDeleted]}
            >
              <Text style={[styles.chipText, includeDeleted && { color: COLORS.loss }]}>
                {includeDeleted ? 'Showing Deleted' : 'Show Deleted'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </View>

      {errorMsg ? (
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <ErrorBanner message={errorMsg} onRetry={() => loadLedger(false)} />
        </View>
      ) : null}

      {loading ? (
        <LoadingState label="Loading date-wise logs..." />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadLedger(true)}
              colors={[COLORS.primary]}
            />
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionDate}>{formatDateHeading(section.title)}</Text>
              <Text style={styles.sectionTotal}>{formatINR(section.totalSpent)}</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <ExpenseRow
              expense={item}
              onPress={() =>
                item.isDeleted
                  ? undefined
                  : navigation.navigate('AddEditExpense', { expense: item })
              }
              onRestore={isOwner ? () => handleRestore(item) : undefined}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="calendar-outline"
              title="No expenses match these filters"
              subtitle="Add a new purchase or clear filters to view your workshop ledger."
              actionLabel="Add Expense"
              onAction={() =>
                navigation.navigate('AddEditExpense', { seasonYear: seasonFilter || activeYear })
              }
            />
          }
        />
      )}

      <TouchableOpacity
        activeOpacity={0.88}
        style={styles.fab}
        onPress={() =>
          navigation.navigate('AddEditExpense', { seasonYear: seasonFilter || activeYear })
        }
      >
        <Ionicons name="add" size={28} color={COLORS.textInverse} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    paddingTop: 52,
    paddingBottom: 14,
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
  },
  headerSub: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '600',
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primarySoft,
  },
  exportText: {
    color: COLORS.primary,
    fontSize: 12.5,
    fontWeight: '700',
  },
  filterBox: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 6,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 7,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  chipDeleted: {
    backgroundColor: COLORS.lossSoft,
    borderColor: COLORS.lossBorder,
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 96,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  sectionDate: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  sectionTotal: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW.floating,
  },
});
