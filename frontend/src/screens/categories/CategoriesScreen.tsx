import React, { useCallback, useState } from 'react';
import {
  FlatList,
  Modal,
  RefreshControl,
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
import Toast from 'react-native-toast-message';
import { createCategory, listCategories, restoreCategory } from '../../api/categories.api';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { LoadingState } from '../../components/ui/LoadingState';
import { SeasonPickerStrip } from '../../components/ui/SeasonPickerStrip';
import { useAuth } from '../../context/AuthContext';
import { COLORS, RADIUS, SHADOW, SPACING } from '../../theme/theme';
import { Category } from '../../types/domain';
import { AppStackParamList, MainTabParamList } from '../../types/navigation';
import { parseApiError } from '../../utils/errors';
import { formatINR, formatShortDate } from '../../utils/format';

type NavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'CategoriesTab'>,
  NativeStackNavigationProp<AppStackParamList>
>;

export const CategoriesScreen: React.FC = () => {
  const navigation = useNavigation<NavProp>();
  const { activeYear } = useAuth();

  const [seasonFilter, setSeasonFilter] = useState<number | null>(activeYear);
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [items, setItems] = useState<Category[]>([]);
  const [canCreateInline, setCanCreateInline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const loadCategories = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await listCategories({
          q: search.trim() || undefined,
          includeArchived: showArchived,
          includeStats: true,
          seasonYear: seasonFilter ?? undefined,
        });
        setItems(res.items.filter((c) => (showArchived ? c.isArchived : !c.isArchived)));
        setCanCreateInline(res.meta.canCreateInline);
      } catch (err) {
        setErrorMsg(parseApiError(err).message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [search, showArchived, seasonFilter]
  );

  useFocusEffect(
    useCallback(() => {
      loadCategories(false);
    }, [loadCategories])
  );

  const handleCreate = async (nameToCreate?: string) => {
    const clean = (nameToCreate ?? newName).trim();
    if (!clean) return;
    setCreating(true);
    try {
      const { category, message } = await createCategory(clean);
      Toast.show({
        type: 'success',
        text1: message || `Category "${category.name}" ready`,
      });
      setNewName('');
      setModalOpen(false);
      setSearch('');
      loadCategories(true);
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Could not create', text2: parseApiError(err).message });
    } finally {
      setCreating(false);
    }
  };

  const handleRestore = async (cat: Category) => {
    try {
      await restoreCategory(cat.id);
      Toast.show({ type: 'success', text1: `Restored "${cat.name}"` });
      loadCategories(true);
    } catch (err) {
      Toast.show({ type: 'error', text1: 'Restore failed', text2: parseApiError(err).message });
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Categories</Text>
          <Text style={styles.headerSub}>Tap any category for full date-wise logs</Text>
        </View>
        <TouchableOpacity style={styles.addBtn} onPress={() => setModalOpen(true)}>
          <Ionicons name="add" size={18} color={COLORS.textInverse} />
          <Text style={styles.addBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterBox}>
        <View style={styles.searchRow}>
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search or type new category..."
            placeholderTextColor={COLORS.textMuted}
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>

        {canCreateInline && search.trim().length > 0 && !showArchived ? (
          <TouchableOpacity
            style={styles.inlineCreate}
            onPress={() => handleCreate(search.trim())}
          >
            <Ionicons name="add-circle" size={20} color={COLORS.profit} />
            <Text style={styles.inlineCreateText}>
              Create new category “{search.trim()}”
            </Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.toggleRow}>
          <TouchableOpacity
            onPress={() => setShowArchived(false)}
            style={[styles.tabPill, !showArchived && styles.tabPillActive]}
          >
            <Text style={[styles.tabPillText, !showArchived && styles.tabPillTextActive]}>
              Active
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowArchived(true)}
            style={[styles.tabPill, showArchived && styles.tabPillActive]}
          >
            <Text style={[styles.tabPillText, showArchived && styles.tabPillTextActive]}>
              Archived
            </Text>
          </TouchableOpacity>
        </View>

        <SeasonPickerStrip selectedYear={seasonFilter} includeAll onSelect={setSeasonFilter} />
      </View>

      {errorMsg ? (
        <View style={{ paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm }}>
          <ErrorBanner message={errorMsg} onRetry={() => loadCategories(false)} />
        </View>
      ) : null}

      {loading ? (
        <LoadingState label="Loading categories..." />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(c) => c.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadCategories(true)}
              colors={[COLORS.primary]}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.82}
              style={styles.catCard}
              onPress={() =>
                navigation.navigate('CategoryDetail', {
                  category: item,
                  seasonYear: seasonFilter ?? undefined,
                })
              }
            >
              <View style={styles.catIcon}>
                <Ionicons
                  name={item.isDefault ? 'bookmark' : 'pricetag'}
                  size={20}
                  color={item.isArchived ? COLORS.textMuted : COLORS.primary}
                />
              </View>
              <View style={styles.catBody}>
                <View style={styles.catTitleRow}>
                  <Text style={styles.catName}>{item.name}</Text>
                  {item.isDefault ? (
                    <View style={styles.defaultTag}>
                      <Text style={styles.defaultTagText}>Default</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.catMeta}>
                  {item.stats?.expenseCount ?? 0} entries
                  {item.stats?.lastExpenseDate
                    ? ` · Last ${formatShortDate(item.stats.lastExpenseDate)}`
                    : ' · No logs yet'}
                </Text>
              </View>
              <View style={styles.catRight}>
                <Text style={styles.catTotal}>{formatINR(item.stats?.totalSpent ?? 0)}</Text>
                {item.isArchived ? (
                  <TouchableOpacity
                    style={styles.restoreBtn}
                    onPress={() => handleRestore(item)}
                  >
                    <Text style={styles.restoreText}>Restore</Text>
                  </TouchableOpacity>
                ) : (
                  <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
                )}
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <EmptyState
              icon={showArchived ? 'archive-outline' : 'pricetags-outline'}
              title={showArchived ? 'No archived categories' : 'No matching categories'}
              subtitle={
                showArchived
                  ? 'Archived categories remain safe here and keep all historical logs.'
                  : 'Create a custom category like Bamboo, Transport, or Electricity.'
              }
              actionLabel={!showArchived ? 'Create Category' : undefined}
              onAction={!showArchived ? () => setModalOpen(true) : undefined}
            />
          }
        />
      )}

      {/* Create Category Modal */}
      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>New Expense Category</Text>
            <Text style={styles.modalSub}>
              Once added, managers &amp; owners will see it automatically as they type.
            </Text>
            <AppInput
              label="Category Name"
              placeholder="e.g. Bamboo, Transport, Electricity"
              value={newName}
              onChangeText={setNewName}
              autoFocus
            />
            <View style={styles.modalActions}>
              <AppButton
                title="Cancel"
                variant="secondary"
                compact
                onPress={() => setModalOpen(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Save Category"
                compact
                loading={creating}
                onPress={() => handleCreate()}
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
  headerTitle: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  headerSub: { fontSize: 12.5, color: COLORS.textMuted, marginTop: 2 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  addBtnText: { color: COLORS.textInverse, fontWeight: '700', fontSize: 13 },
  filterBox: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 8,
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
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  inlineCreate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.profitSoft,
    borderWidth: 1,
    borderColor: COLORS.profitBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inlineCreateText: { color: COLORS.profit, fontWeight: '700', fontSize: 13.5 },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
  },
  tabPillActive: {
    backgroundColor: COLORS.primarySoft,
  },
  tabPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  tabPillTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },
  listContent: {
    padding: SPACING.lg,
    gap: 10,
    paddingBottom: 36,
  },
  catCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    ...SHADOW.card,
  },
  catIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  catBody: { flex: 1 },
  catTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  catName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  defaultTag: {
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  defaultTagText: { fontSize: 10, fontWeight: '800', color: COLORS.warning },
  catMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 3 },
  catRight: { alignItems: 'flex-end', gap: 4 },
  catTotal: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  restoreBtn: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.profitSoft,
    borderWidth: 1,
    borderColor: COLORS.profitBorder,
  },
  restoreText: { fontSize: 11, fontWeight: '700', color: COLORS.profit },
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
  modalSub: { fontSize: 13, color: COLORS.textMuted, marginTop: 4, marginBottom: 16 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
});
