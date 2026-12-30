import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS, SPACING } from '../../theme/theme';

export const ErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
  actionLabel?: string;
}> = ({ message, onRetry, actionLabel = 'Retry' }) => (
  <View style={styles.box}>
    <Ionicons name="alert-circle-outline" size={20} color={COLORS.loss} style={styles.icon} />
    <Text style={styles.text}>{message}</Text>
    {onRetry ? (
      <TouchableOpacity onPress={onRetry} style={styles.retryBtn}>
        <Text style={styles.retryText}>{actionLabel}</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.lossSoft,
    borderColor: COLORS.lossBorder,
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  icon: {
    marginRight: 8,
  },
  text: {
    flex: 1,
    color: COLORS.loss,
    fontSize: 13,
    fontWeight: '500',
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.lossBorder,
    borderWidth: 1,
    marginLeft: 8,
  },
  retryText: {
    color: COLORS.loss,
    fontSize: 12,
    fontWeight: '700',
  },
});
