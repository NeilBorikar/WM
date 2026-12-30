import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Toast from 'react-native-toast-message';
import { createExpense, deleteExpense, updateExpense } from '../../api/expenses.api';
import { CategoryPicker, SelectedCategoryValue } from '../../components/CategoryPicker';
import { AppButton } from '../../components/ui/AppButton';
import { AppInput } from '../../components/ui/AppInput';
import { Card } from '../../components/ui/Card';
import { ErrorBanner } from '../../components/ui/ErrorBanner';
import { useAuth } from '../../context/AuthContext';
import { COLORS, PAYMENT_MODE_LABELS, RADIUS, SPACING } from '../../theme/theme';
import { PaymentMode } from '../../types/domain';
import { AppStackParamList } from '../../types/navigation';
import { parseApiError } from '../../utils/errors';
import { isValidDateKey, todayDateKey } from '../../utils/format';

type Props = NativeStackScreenProps<AppStackParamList, 'AddEditExpense'>;

const MODES: PaymentMode[] = ['cash', 'upi', 'bank', 'credit', 'cheque', 'other'];

export const AddEditExpenseScreen: React.FC<Props> = ({ route, navigation }) => {
  const { activeYear, isOwner, user } = useAuth();
  const existing = route.params?.expense;
  const isEditing = Boolean(existing);

  const [category, setCategory] = useState<SelectedCategoryValue | null>(
    existing
      ? { categoryId: existing.categoryId, categoryName: existing.categoryName, isNew: false }
      : route.params?.initialCategoryName
        ? {
            categoryId: route.params.initialCategoryId,
            categoryName: route.params.initialCategoryName,
            isNew: false,
          }
        : null
  );
  const [itemName, setItemName] = useState(existing?.itemName || '');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [quantity, setQuantity] = useState(
    existing?.quantity !== null && existing?.quantity !== undefined ? String(existing.quantity) : ''
  );
  const [unit, setUnit] = useState(existing?.unit || '');
  const [expenseDate, setExpenseDate] = useState(existing?.dateKey || todayDateKey());
  const [seasonYear, setSeasonYear] = useState(
    String(existing?.seasonYear || route.params?.seasonYear || activeYear)
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>(existing?.paymentMode || 'cash');
  const [vendorName, setVendorName] = useState(existing?.vendorName || '');
  const [notes, setNotes] = useState(existing?.notes || '');

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const setYesterday = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    setExpenseDate(`${y}-${m}-${day}`);
    setSeasonYear(String(y));
  };

  const setToday = () => {
    const today = todayDateKey();
    setExpenseDate(today);
    setSeasonYear(today.slice(0, 4));
  };

  const handleSave = async () => {
    if (!category || (!category.categoryId && !category.categoryName.trim())) {
      setErrorMsg('Select an existing category or type a new one.');
      return;
    }
    if (!itemName.trim()) {
      setErrorMsg('Enter what was purchased (item name or work description).');
      return;
    }
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Enter a valid amount greater than ₹0.');
      return;
    }
    if (!isValidDateKey(expenseDate)) {
      setErrorMsg('Enter a valid date in YYYY-MM-DD format.');
      return;
    }
    const parsedQty = quantity.trim() ? Number(quantity) : null;
    if (parsedQty !== null && (!Number.isFinite(parsedQty) || parsedQty <= 0)) {
      setErrorMsg('Quantity must be a positive number.');
      return;
    }
    const parsedYear = Number(seasonYear);
    if (!Number.isInteger(parsedYear) || parsedYear < 2000 || parsedYear > 2100) {
      setErrorMsg('Enter a valid season year (e.g. 2026).');
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    try {
      const payload = {
        ...(category.categoryId
          ? { categoryId: category.categoryId }
          : { categoryName: category.categoryName.trim() }),
        itemName: itemName.trim(),
        amount: parsedAmount,
        quantity: parsedQty,
        unit: unit.trim() || null,
        expenseDate: expenseDate.trim(),
        seasonYear: parsedYear,
        paymentMode,
        vendorName: vendorName.trim() || null,
        notes: notes.trim() || null,
      };

      if (isEditing && existing) {
        await updateExpense(existing.id, payload);
        Toast.show({ type: 'success', text1: 'Expense updated' });
      } else {
        const created = await createExpense(payload);
        Toast.show({
          type: 'success',
          text1: 'Expense saved',
          text2: `₹${created.amount} logged under ${created.categoryName}`,
        });
      }
      navigation.goBack();
    } catch (err) {
      setErrorMsg(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const canDelete =
    isEditing && existing && (isOwner || existing.addedBy.id === user?.id);

  const handleDelete = () => {
    if (!existing) return;
    Alert.alert(
      'Delete Expense?',
      `Remove "${existing.itemName}" (₹${existing.amount})? The owner can restore it anytime from the Ledger.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteExpense(existing.id);
              Toast.show({ type: 'info', text1: 'Expense deleted' });
              navigation.goBack();
            } catch (err) {
              Toast.show({
                type: 'error',
                text1: 'Delete failed',
                text2: parseApiError(err).message,
              });
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {errorMsg ? <ErrorBanner message={errorMsg} /> : null}

        <Card>
          <CategoryPicker value={category} onChange={setCategory} />

          <AppInput
            label="Item / Description *"
            placeholder="e.g. POP 25kg bags, Acrylic colour, Daily lunch"
            leftIcon="cube-outline"
            value={itemName}
            onChangeText={setItemName}
          />

          <AppInput
            label="Amount Spent (₹) *"
            placeholder="0.00"
            keyboardType="decimal-pad"
            leftPrefix="₹"
            value={amount}
            onChangeText={setAmount}
          />

          <View style={styles.row2}>
            <AppInput
              label="Quantity (Optional)"
              placeholder="e.g. 10"
              keyboardType="decimal-pad"
              value={quantity}
              onChangeText={setQuantity}
              containerStyle={{ flex: 1 }}
            />
            <AppInput
              label="Unit (Optional)"
              placeholder="e.g. bags, kg, ltr"
              value={unit}
              onChangeText={setUnit}
              containerStyle={{ flex: 1 }}
            />
          </View>

          <View style={styles.dateRowHeader}>
            <Text style={styles.fieldLabel}>Purchase Date (YYYY-MM-DD) *</Text>
            <View style={styles.quickDateBtns}>
              <TouchableOpacity onPress={setToday} style={styles.quickDateChip}>
                <Text style={styles.quickDateText}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={setYesterday} style={styles.quickDateChip}>
                <Text style={styles.quickDateText}>Yesterday</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.row2}>
            <AppInput
              placeholder="2026-08-22"
              leftIcon="calendar-outline"
              value={expenseDate}
              onChangeText={setExpenseDate}
              containerStyle={{ flex: 1.5 }}
            />
            <AppInput
              placeholder="2026"
              keyboardType="number-pad"
              value={seasonYear}
              onChangeText={setSeasonYear}
              containerStyle={{ flex: 0.9 }}
            />
          </View>

          <Text style={styles.fieldLabel}>Payment Mode</Text>
          <View style={styles.modeGrid}>
            {MODES.map((mode) => {
              const active = paymentMode === mode;
              const info = PAYMENT_MODE_LABELS[mode];
              return (
                <TouchableOpacity
                  key={mode}
                  onPress={() => setPaymentMode(mode)}
                  style={[styles.modeChip, active && styles.modeChipActive]}
                >
                  <Ionicons
                    name={info.icon as keyof typeof Ionicons.glyphMap}
                    size={15}
                    color={active ? COLORS.textInverse : COLORS.primary}
                  />
                  <Text style={[styles.modeChipText, active && styles.modeChipTextActive]}>
                    {info.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <AppInput
            label="Supplier / Vendor (Optional)"
            placeholder="e.g. Mahalaxmi Hardware"
            leftIcon="storefront-outline"
            value={vendorName}
            onChangeText={setVendorName}
          />

          <AppInput
            label="Notes (Optional)"
            placeholder="Bill number, worker names, extra details..."
            multiline
            value={notes}
            onChangeText={setNotes}
          />

          <AppButton
            title={isEditing ? 'Update Expense' : 'Save Expense'}
            icon="checkmark-circle-outline"
            onPress={handleSave}
            loading={saving}
          />

          {canDelete ? (
            <AppButton
              title="Delete Expense"
              variant="danger"
              icon="trash-outline"
              onPress={handleDelete}
              loading={deleting}
              style={{ marginTop: 10 }}
            />
          ) : null}
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: SPACING.lg, paddingBottom: 40 },
  row2: { flexDirection: 'row', gap: 10 },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  dateRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  quickDateBtns: { flexDirection: 'row', gap: 6 },
  quickDateChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primarySoft,
  },
  quickDateText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  modeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: SPACING.md,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  modeChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  modeChipText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primary,
  },
  modeChipTextActive: {
    color: COLORS.textInverse,
  },
});
