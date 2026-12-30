import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { listCategories } from '../api/categories.api';
import { Category } from '../types/domain';
import { COLORS, RADIUS, SPACING } from '../theme/theme';

export interface SelectedCategoryValue {
  categoryId?: string;
  categoryName: string;
  isNew?: boolean;
}

interface CategoryPickerProps {
  value: SelectedCategoryValue | null;
  onChange: (val: SelectedCategoryValue) => void;
  error?: string | null;
}

/**
 * Typeahead Category Combobox.
 * - Searches live via `GET /api/v1/categories?q=...` (prefix + most-used ranked).
 * - Displays existing matches as you type.
 * - Shows a 1-tap `+ Add "<query>"` option whenever no exact match exists.
 *   When selected, the backend creates the category atomically on expense submit!
 */
export const CategoryPicker: React.FC<CategoryPickerProps> = ({ value, onChange, error }) => {
  const [query, setQuery] = useState(value?.categoryName || '');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Category[]>([]);
  const [canCreateInline, setCanCreateInline] = useState(false);

  useEffect(() => {
    if (value?.categoryName && value.categoryName !== query && !open) {
      setQuery(value.categoryName);
    }
  }, [value?.categoryName, open]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await listCategories({ q: query, includeStats: false });
        if (!active) return;
        setSuggestions(res.items);
        setCanCreateInline(res.meta.canCreateInline);
      } catch {
        if (!active) return;
        setSuggestions([]);
        setCanCreateInline(query.trim().length > 0);
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, open]);

  const handleSelectExisting = (cat: Category) => {
    setQuery(cat.name);
    setOpen(false);
    onChange({ categoryId: cat.id, categoryName: cat.name, isNew: false });
  };

  const handleSelectNew = () => {
    const clean = query.trim().replace(/\s+/g, ' ');
    if (!clean) return;
    setQuery(clean);
    setOpen(false);
    onChange({ categoryName: clean, isNew: true });
  };

  const handleTextChange = (text: string) => {
    setQuery(text);
    setOpen(true);
    if (text.trim()) {
      // Optimistically hold typed category name if user submits directly
      onChange({ categoryName: text.trim().replace(/\s+/g, ' '), isNew: true });
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Category (type to search or add new)</Text>
      <View
        style={[
          styles.inputBox,
          { borderColor: error ? COLORS.loss : open ? COLORS.primary : COLORS.border },
        ]}
      >
        <Ionicons name="pricetags-outline" size={18} color={COLORS.primary} style={styles.icon} />
        <TextInput
          value={query}
          onChangeText={handleTextChange}
          onFocus={() => setOpen(true)}
          placeholder="e.g. POP, Colour, Fibre, Bamboo..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.input}
          autoCapitalize="words"
        />
        {value?.isNew && query.trim().length > 0 ? (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>NEW</Text>
          </View>
        ) : null}
        {query.length > 0 ? (
          <TouchableOpacity
            onPress={() => {
              setQuery('');
              setOpen(true);
            }}
            hitSlop={8}
          >
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        ) : null}
      </View>

      {open ? (
        <View style={styles.dropdown}>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.loadingText}>Searching categories...</Text>
            </View>
          ) : (
            <>
              {canCreateInline && query.trim().length > 0 ? (
                <TouchableOpacity style={styles.createRow} onPress={handleSelectNew}>
                  <Ionicons name="add-circle" size={20} color={COLORS.profit} />
                  <Text style={styles.createText}>
                    Add new category “{query.trim().replace(/\s+/g, ' ')}”
                  </Text>
                </TouchableOpacity>
              ) : null}

              {suggestions.length === 0 && !canCreateInline ? (
                <Text style={styles.emptyText}>Start typing to find or create a category.</Text>
              ) : (
                suggestions.slice(0, 8).map((cat) => {
                  const selected = value?.categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      style={[styles.optionRow, selected && styles.optionSelected]}
                      onPress={() => handleSelectExisting(cat)}
                    >
                      <View style={styles.optionLeft}>
                        <Ionicons
                          name={cat.isDefault ? 'bookmark-outline' : 'pricetag-outline'}
                          size={16}
                          color={selected ? COLORS.primary : COLORS.textMuted}
                        />
                        <Text style={[styles.optionText, selected && styles.optionTextSelected]}>
                          {cat.name}
                        </Text>
                      </View>
                      {cat.usageCount > 0 ? (
                        <Text style={styles.usageText}>used {cat.usageCount}x</Text>
                      ) : cat.isDefault ? (
                        <Text style={styles.usageText}>default</Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })
              )}

              <TouchableOpacity style={styles.closeRow} onPress={() => setOpen(false)}>
                <Text style={styles.closeText}>Done</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginBottom: SPACING.md,
    zIndex: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.4,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  icon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 10,
  },
  newBadge: {
    backgroundColor: COLORS.profitSoft,
    borderColor: COLORS.profitBorder,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    marginRight: 6,
  },
  newBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.profit,
  },
  dropdown: {
    marginTop: 6,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    overflow: 'hidden',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: COLORS.profitSoft,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.profitBorder,
  },
  createText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.profit,
    flex: 1,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceMuted,
  },
  optionSelected: {
    backgroundColor: COLORS.primarySoft,
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  optionTextSelected: {
    fontWeight: '700',
    color: COLORS.primary,
  },
  usageText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  emptyText: {
    padding: 14,
    fontSize: 13,
    color: COLORS.textMuted,
  },
  closeRow: {
    alignItems: 'center',
    paddingVertical: 9,
    backgroundColor: COLORS.surfaceMuted,
  },
  closeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.loss,
    marginTop: 4,
  },
});
