import axios from 'axios';
import { ENV } from '../config/env';
import { clearSessionStorage, getToken } from '../utils/storage';

type UnauthorizedHandler = (message: string) => void;
let onUnauthorized: UnauthorizedHandler | null = null;

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  onUnauthorized = handler;
}

const AUTH_EXEMPT_PATHS = ['/auth/login-bizfolio', '/auth/register', '/health/live', '/health/ready'];

export const apiClient = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: ENV.API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  const token = await getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || '');
    const isExempt = AUTH_EXEMPT_PATHS.some((p) => url.includes(p));

    if (status === 401 && !isExempt) {
      const message =
        error?.response?.data?.message || 'Your session expired. Please sign in again.';
      await clearSessionStorage();
      onUnauthorized?.(message);
    }

    return Promise.reject(error);
  }
);
