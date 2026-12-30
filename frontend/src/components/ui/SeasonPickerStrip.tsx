import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { COLORS, RADIUS, SPACING } from '../../theme/theme';

export const SeasonPickerStrip: React.FC<{
  selectedYear: number | null;
  includeAll?: boolean;
  onSelect: (year: number | null) => void;
}> = ({ selectedYear, includeAll = false, onSelect }) => {
  const current = new Date().getFullYear();
  const years = [current + 1, current, current - 1, current - 2, current - 3];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {includeAll ? (
        <TouchableOpacity
          onPress={() => onSelect(null)}
          style={[styles.chip, selectedYear === null && styles.chipActive]}
        >
          <Text style={[styles.text, selectedYear === null && styles.textActive]}>All Years</Text>
        </TouchableOpacity>
      ) : null}
      {years.map((y) => {
        const active = selectedYear === y;
        return (
          <TouchableOpacity
            key={y}
            onPress={() => onSelect(y)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.text, active && styles.textActive]}>{y}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: SPACING.xs,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surface,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  textActive: {
    color: COLORS.textInverse,
  },
});
