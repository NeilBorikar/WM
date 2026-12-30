/**
 * Clean, high-contrast light design system for workshop owners & managers.
 * Deep Navy primary for financial trust, warm ivory canvas for long daily use,
 * semantic Emerald (Profit / Inflow), Crimson (Loss / Outflow), Amber (Pending).
 */
export const COLORS = Object.freeze({
  // Brand
  primary: '#1E3A5F',
  primaryDark: '#12263F',
  primaryLight: '#2E568A',
  primarySoft: '#EBF1F8',

  // Accents
  accent: '#D97706', // Warm saffron gold (Ganeshotsav / workshop identity)
  accentSoft: '#FEF3C7',

  // Surfaces (light-first, low-glare)
  background: '#F6F7FA',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  // Typography
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  textInverse: '#FFFFFF',

  // Semantic Finance
  profit: '#059669',
  profitSoft: '#ECFDF5',
  profitBorder: '#A7F3D0',

  loss: '#DC2626',
  lossSoft: '#FEF2F2',
  lossBorder: '#FECACA',

  warning: '#B45309',
  warningSoft: '#FFFBEB',
  warningBorder: '#FDE68A',

  info: '#0284C7',
  infoSoft: '#F0F9FF',
});

export const SPACING = Object.freeze({
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
});

export const RADIUS = Object.freeze({
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
});

export const SHADOW = Object.freeze({
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  floating: {
    shadowColor: '#1E3A5F',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
});

export const PAYMENT_MODE_LABELS: Record<string, { label: string; icon: string }> = {
  cash: { label: 'Cash', icon: 'cash-outline' },
  upi: { label: 'UPI', icon: 'phone-portrait-outline' },
  bank: { label: 'Bank', icon: 'business-outline' },
  credit: { label: 'Credit / Udhar', icon: 'time-outline' },
  cheque: { label: 'Cheque', icon: 'document-text-outline' },
  other: { label: 'Other', icon: 'ellipsis-horizontal-circle-outline' },
};
