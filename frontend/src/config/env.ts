import Constants from 'expo-constants';

const FALLBACK_API_URL = 'https://wm-cute.onrender.com/api/v1';

function normalizeApiUrl(raw?: string | null): string {
  const cleaned = (raw || FALLBACK_API_URL).trim().replace(/\/+$/, '');
  if (cleaned.endsWith('/api/v1')) return cleaned;
  if (cleaned.endsWith('/api')) return `${cleaned}/v1`;
  return `${cleaned}/api/v1`;
}

const configuredUrl =
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ||
  FALLBACK_API_URL;

export const ENV = Object.freeze({
  API_BASE_URL: normalizeApiUrl(configuredUrl),
  API_TIMEOUT_MS: 35000, // Accommodates Render free-tier cold start
  APP_NAME: 'Expense Sculptor',
  CURRENCY_SYMBOL: '₹',
});
