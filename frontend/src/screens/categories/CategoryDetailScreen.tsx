import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import Toast from 'react-native-toast-message';
import {
  archiveCategory,
  fetchCategoryExpenses,
  renameCategory,
  restoreCategory,
} from '../../api/categories.api';
import { ExpenseRow } from '../../components/ExpenseRow';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingState } from '../../components/ui/LoadingState';
import { SeasonPickerStrip } from '../../components/ui/SeasonPickerStrip';
import { COLORS, RADIUS, SHADOW, SPACING } from '../../theme/theme';
import { Category, ExpenseDateLogGroup, ExpenseSummary } from '../../types/domain';
import { AppStackParamList } from '../../types/navigation';
import { parseApiError } from '../../utils/errors';
import { formatDateHeading, formatINR } from '../../utils/format';

type Props = NativeStackScreenProps<AppStackParamList, 'CategoryDetail'>;

export const CategoryDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const [category, setCategory] = useState<Category>(route.params.category);
  const [seasonFilter, setSeasonFilter] = useState<number | null>(
    route.params.seasonYear ?? null
  );
  const [summary, setSummary] = useState<ExpenseSummary | null>(null);
  const [groups, setGroups] = useState<ExpenseDateLogGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameText, setRenameText] = useState(route.params.category.name);
  const [savingRename, setSavingRename] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchCategoryExpenses(category.id, {
          seasonYear: seasonFilter ?? undefined,
          limit: 100,
          sortOrder: 'desc',
        });
        setCategory(res.data.category);
        setSummary(res.data.summary);
        setGroups(res.data.dateLogs || []);
      } catch (err) {
        setErrorMsg(parseApiError(err).message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [category.id, seasonFilter]
  );

  useFocusEffect(
    useCallback(() => {
      loadData(false);
    }, [loadData])
  );

  const handleRename = async () => {
    const clean = renameText.trim();
    if (!clean) return;
    setSavingRename(true);
    try {
      const updated = await renameCategory(category.id, clean);
      setCategory(updated);
      setRenameOpen(false);
      Toast.show({ type: 'success', text1: `Renamed to "${updated.name}"` });
      loadData(true);
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Rename failed', text2: parseApiError(err).message });
    } finally {
      setSavingRename(false);
    }
  };

  const handleToggleArchive = () => {
    const archiving = !category.isArchived;
    Alert.alert(
      archiving ? 'Archive Category?' : 'Restore Category?',
      archiving
        ? `Hide "${category.name}" from quick suggestions? All past expense logs remain intact.`
        : `Restore "${category.name}" to active categories?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: archiving ? 'Archive' : 'Restore',
          style: archiving ? 'destructive' : 'default',
          onPress: async () => {
            try {
              const updated = archiving
                ? await archiveCategory(category.id)
                : await restoreCategory(category.id);
              setCategory(updated);
              Toast.show({
                type: 'success',
                text1: archiving ? 'Category archived' : 'Category restored',
              });
            } catch (err) {
              Toast.show({ type: 'error', text1: 'Action failed', text2: parseApiError(err).message });
            }
          },
        },
      ]
    );
  };

  const sections = groups.map((g) => ({
    title: g.date,
    totalSpent: g.totalSpent,
    data: g.entries,
  }));

  return (
    <View style={styles.container}>
      {/* Summary Header */}
      <View style={styles.topCard}>
        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.catTitle}>{category.name}</Text>
            <Text style={styles.catMeta}>
              {category.isDefault ? 'Default category' : 'Custom category'}
              {category.isArchived ? ' · Archived' : ''}
            </Text>
          </View>
          <View style={styles.actionsRow}>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => {
                setRenameText(category.name);
                setRenameOpen(true);
              }}
            >
              <Ionicons name="create-outline" size={19} color={COLORS.primary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={handleToggleArchive}>
              <Ionicons
                name={category.isArchived ? 'refresh-outline' : 'archive-outline'}
                size={19}
                color={category.isArchived ? COLORS.profit : COLORS.warning}
              />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.statStrip}>
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Total Spent</Text>
            <Text style={styles.statVal}>{formatINR(summary?.totalSpent ?? 0)}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Entries</Text>
            <Text style={styles.statVal}>{summary?.expenseCount ?? 0}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statCol}>
            <Text style={styles.statLabel}>Average</Text>
            <Text style={styles.statVal}>{formatINR(summary?.averageExpense ?? 0)}</Text>
          </View>
        </View>

        <SeasonPickerStrip selectedYear={seasonFilter} includeAll onSelect={setSeasonFilter} />
      </View>

      {errorMsg ? (
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <ErrorBanner message={errorMsg} onRetry={() => loadData(false)} />
        </View>
      ) : null}

      {loading ? (
        <LoadingState label="Loading date-wise logs..." />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled
          contentContainerStyle={{ paddingBottom: 96 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadData(true)}
              colors={[COLORS.primary]}
            />
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.secHeader}>
              <Text style={styles.secDate}>{formatDateHeading(section.title)}</Text>
              <Text style={styles.secTotal}>{formatINR(section.totalSpent)}</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <ExpenseRow
              expense={item}
              showCategoryBadge={false}
              onPress={() => navigation.navigate('AddEditExpense', { expense: item })}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              icon="receipt-outline"
              title={`No "${category.name}" expenses yet`}
              subtitle="Log your first purchase in this category to start date-wise tracking."
              actionLabel={`Add ${category.name} Expense`}
              onAction={() =>
                navigation.navigate('AddEditExpense', {
                  initialCategoryId: category.id,
                  initialCategoryName: category.name,
                  seasonYear: seasonFilter || undefined,
                })
              }
            />
          }
        />
      )}

      <TouchableOpacity
        activeOpacity={0.88}
        style={styles.fab}
        onPress={() =>
          navigation.navigate('AddEditExpense', {
            initialCategoryId: category.id,
            initialCategoryName: category.name,
            seasonYear: seasonFilter || undefined,
          })
        }
      >
        <Ionicons name="add" size={28} color={COLORS.textInverse} />
      </TouchableOpacity>

      <Modal
        visible={renameOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Rename Category</Text>
            <Text style={styles.modalSub}>
              Historical expenses under this category will automatically update their label.
            </Text>
            <AppInput value={renameText} onChangeText={setRenameText} autoFocus />
            <View style={styles.modalActions}>
              <AppButton
                title="Cancel"
                variant="secondary"
                compact
                onPress={() => setRenameOpen(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Save"
                compact
                loading={savingRename}
                onPress={handleRename}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  topCard: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  catTitle: { fontSize: 21, fontWeight: '800', color: COLORS.text },
  catMeta: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    marginBottom: SPACING.sm,
  },
  statCol: { flex: 1, alignItems: 'center' },
  statLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600' },
  statVal: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginTop: 2 },
  divider: { width: 1, height: 28, backgroundColor: COLORS.borderStrong },
  secHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  secDate: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
  },
  secTotal: { fontSize: 13, fontWeight: '800', color: COLORS.primary },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  modalCard: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  modalSub: { fontSize: 13, color: COLORS.textMuted, marginTop: 4, marginBottom: 14 },
  modalActions: { flexDirection: 'row', gap: 10 },
});
