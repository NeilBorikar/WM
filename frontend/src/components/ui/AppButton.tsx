import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../../theme/theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'accent';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
  compact?: boolean;
}

export const AppButton: React.FC<AppButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
  compact = false,
}) => {
  const isDisabled = disabled || loading;

  const palette = {
    primary: { bg: COLORS.primary, border: COLORS.primary, text: COLORS.textInverse },
    secondary: { bg: COLORS.surface, border: COLORS.borderStrong, text: COLORS.primary },
    danger: { bg: COLORS.loss, border: COLORS.loss, text: COLORS.textInverse },
    ghost: { bg: 'transparent', border: 'transparent', text: COLORS.primary },
    accent: { bg: COLORS.accent, border: COLORS.accent, text: COLORS.textInverse },
  }[variant];

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        compact && styles.compact,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: isDisabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <>
          {icon ? (
            <Ionicons name={icon} size={compact ? 16 : 18} color={palette.text} style={styles.icon} />
          ) : null}
          <Text style={[styles.text, compact && styles.textCompact, { color: palette.text }]}>
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  compact: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
  },
  icon: {
    marginRight: 7,
  },
  text: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  textCompact: {
    fontSize: 13,
  },
});
