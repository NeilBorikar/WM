import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { DailyTrendItem, TopCategoryItem } from '../types/domain';
import { COLORS, RADIUS, SPACING } from '../theme/theme';
import { formatINR, formatShortDate } from '../utils/format';

export const CategoryShareBars: React.FC<{ items: TopCategoryItem[] }> = ({ items }) => {
  if (items.length === 0) return null;
  const maxSpent = Math.max(...items.map((i) => i.totalSpent), 1);

  return (
    <View style={styles.list}>
      {items.map((item) => {
        const widthPct = Math.max(4, Math.round((item.totalSpent / maxSpent) * 100));
        return (
          <View key={item.categoryId} style={styles.catRow}>
            <View style={styles.catTop}>
              <Text style={styles.catName} numberOfLines={1}>
                {item.categoryName}
                <Text style={styles.catCount}> · {item.expenseCount}</Text>
              </Text>
              <Text style={styles.catAmount}>
                {formatINR(item.totalSpent)} <Text style={styles.catShare}>({item.sharePct}%)</Text>
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${widthPct}%` }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
};

export const DailyTrendBars: React.FC<{ timeline: DailyTrendItem[] }> = ({ timeline }) => {
  if (timeline.length === 0) return null;
  const recent = timeline.slice(-10);
  const maxVal = Math.max(...recent.flatMap((d) => [d.spent, d.received]), 1);

  return (
    <View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: COLORS.profit }]} />
          <Text style={styles.legendText}>Received (BizFolio)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.dot, { backgroundColor: COLORS.loss }]} />
          <Text style={styles.legendText}>Spent (Expenses)</Text>
        </View>
      </View>

      <View style={styles.trendList}>
        {recent.map((day) => {
          const recvPct = Math.round((day.received / maxVal) * 100);
          const spentPct = Math.round((day.spent / maxVal) * 100);
          return (
            <View key={day.date} style={styles.dayRow}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayDate}>{formatShortDate(day.date)}</Text>
                <Text
                  style={[
                    styles.dayNet,
                    { color: day.netCashflow >= 0 ? COLORS.profit : COLORS.loss },
                  ]}
                >
                  {formatINR(day.netCashflow, { signed: true })}
                </Text>
              </View>
              {day.received > 0 ? (
                <View style={styles.barRow}>
                  <View style={[styles.barTrack]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${Math.max(3, recvPct)}%`, backgroundColor: COLORS.profit },
                      ]}
                    />
                  </View>
                  <Text style={styles.barVal}>{formatINR(day.received, { compact: true })}</Text>
                </View>
              ) : null}
              {day.spent > 0 ? (
                <View style={styles.barRow}>
                  <View style={[styles.barTrack]}>
                    <View
                      style={[
                        styles.barFill,
                        { width: `${Math.max(3, spentPct)}%`, backgroundColor: COLORS.loss },
                      ]}
                    />
                  </View>
                  <Text style={styles.barVal}>{formatINR(day.spent, { compact: true })}</Text>
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  list: {
    gap: 12,
  },
  catRow: {
    gap: 5,
  },
  catTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  catName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
    marginRight: 8,
  },
  catCount: {
    fontWeight: '500',
    color: COLORS.textMuted,
    fontSize: 12,
  },
  catAmount: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
  },
  catShare: {
    fontWeight: '500',
    color: COLORS.textMuted,
    fontSize: 12,
  },
  track: {
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.primaryLight,
  },
  legend: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: SPACING.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  trendList: {
    gap: 12,
  },
  dayRow: {
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
    gap: 5,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayDate: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  dayNet: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: RADIUS.pill,
  },
  barVal: {
    width: 58,
    textAlign: 'right',
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
});
