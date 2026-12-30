import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Expense } from '../types/domain';
import { COLORS, PAYMENT_MODE_LABELS, RADIUS, SPACING } from '../theme/theme';
import { formatINR } from '../utils/format';

interface ExpenseRowProps {
  expense: Expense;
  onPress?: () => void;
  onRestore?: () => void;
  showCategoryBadge?: boolean;
}

export const ExpenseRow: React.FC<ExpenseRowProps> = ({
  expense,
  onPress,
  onRestore,
  showCategoryBadge = true,
}) => {
  const modeInfo = PAYMENT_MODE_LABELS[expense.paymentMode] || PAYMENT_MODE_LABELS.other;
  const qtyText =
    expense.quantity !== null && expense.quantity !== undefined
      ? `${expense.quantity}${expense.unit ? ` ${expense.unit}` : ''}`
      : null;

  return (
    <TouchableOpacity
      activeOpacity={onPress ? 0.78 : 1}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.row, expense.isDeleted && styles.deletedRow]}
    >
      <View style={styles.left}>
        <View style={[styles.iconBox, expense.isDeleted && styles.iconBoxDeleted]}>
          <Ionicons
            name={(modeInfo.icon as keyof typeof Ionicons.glyphMap) || 'receipt-outline'}
            size={18}
            color={expense.isDeleted ? COLORS.textMuted : COLORS.primary}
          />
        </View>
        <View style={styles.body}>
          <Text
            style={[styles.itemName, expense.isDeleted && styles.deletedText]}
            numberOfLines={1}
          >
            {expense.itemName}
          </Text>
          <View style={styles.metaRow}>
            {showCategoryBadge ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{expense.categoryName}</Text>
              </View>
            ) : null}
            <Text style={styles.metaText}>{modeInfo.label}</Text>
            {qtyText ? <Text style={styles.metaText}>· {qtyText}</Text> : null}
            {expense.vendorName ? (
              <Text style={styles.metaText} numberOfLines={1}>
                · {expense.vendorName}
              </Text>
            ) : null}
          </View>
          <Text style={styles.actorText}>
            Added by {expense.addedBy.name}
            {expense.isDeleted ? ' · Deleted' : ''}
          </Text>
        </View>
      </View>

      <View style={styles.right}>
        <Text style={[styles.amount, expense.isDeleted && styles.deletedText]}>
          {formatINR(expense.amount)}
        </Text>
        {expense.isDeleted && onRestore ? (
          <TouchableOpacity onPress={onRestore} style={styles.restoreBtn}>
            <Text style={styles.restoreText}>Restore</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  deletedRow: {
    backgroundColor: '#F8FAFC',
    opacity: 0.85,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  iconBoxDeleted: {
    backgroundColor: COLORS.surfaceMuted,
  },
  body: {
    flex: 1,
  },
  itemName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  deletedText: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 3,
  },
  badge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
  },
  metaText: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  actorText: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
  },
  amount: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.loss,
  },
  restoreBtn: {
    marginTop: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.profitSoft,
    borderWidth: 1,
    borderColor: COLORS.profitBorder,
  },
  restoreText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.profit,
  },
});
