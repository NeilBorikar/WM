import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'expense_sculptor_jwt';
const USER_KEY = 'expense_sculptor_user';
const WORKSPACE_KEY = 'expense_sculptor_workspace';

/**
 * Stores the isolated Expense JWT inside hardware-backed SecureStore on mobile
 * (falls back to AsyncStorage on web where SecureStore is unavailable).
 */
export async function saveToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function getToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(TOKEN_KEY);
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function removeToken(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function saveCachedJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function clearSessionStorage(): Promise<void> {
  await Promise.all([
    removeToken(),
    AsyncStorage.removeItem(USER_KEY),
    AsyncStorage.removeItem(WORKSPACE_KEY),
  ]);
}

export { USER_KEY, WORKSPACE_KEY };
