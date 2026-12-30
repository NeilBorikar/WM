import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../../theme/theme';

interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  helper?: string;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  leftPrefix?: string;
  isPassword?: boolean;
  containerStyle?: ViewStyle;
}

export const AppInput: React.FC<AppInputProps> = ({
  label,
  error,
  helper,
  leftIcon,
  leftPrefix,
  isPassword = false,
  containerStyle,
  style,
  multiline,
  ...rest
}) => {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(isPassword);

  const borderColor = error ? COLORS.loss : focused ? COLORS.primary : COLORS.border;

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputBox,
          multiline && styles.multilineBox,
          { borderColor, backgroundColor: rest.editable === false ? COLORS.surfaceMuted : COLORS.surface },
        ]}
      >
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={18}
            color={focused ? COLORS.primary : COLORS.textMuted}
            style={styles.leftIcon}
          />
        ) : null}
        {leftPrefix ? <Text style={styles.prefix}>{leftPrefix}</Text> : null}
        <TextInput
          placeholderTextColor={COLORS.textMuted}
          secureTextEntry={hidden}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.multilineInput, style]}
          {...rest}
        />
        {isPassword ? (
          <TouchableOpacity onPress={() => setHidden((prev) => !prev)} hitSlop={8}>
            <Ionicons
              name={hidden ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color={COLORS.textMuted}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helper ? (
        <Text style={styles.helperText}>{helper}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    marginBottom: SPACING.md,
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
    paddingHorizontal: 12,
    minHeight: 48,
  },
  multilineBox: {
    alignItems: 'flex-start',
    paddingVertical: 10,
    minHeight: 84,
  },
  leftIcon: {
    marginRight: 8,
  },
  prefix: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
    marginRight: 6,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 10,
  },
  multilineInput: {
    textAlignVertical: 'top',
    paddingVertical: 0,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.loss,
    marginTop: 4,
    fontWeight: '500',
  },
  helperText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
});
