import { ApiResponse } from '../types/api';
import { HealthReadyPayload } from '../types/domain';
import { apiClient } from './client';

export async function checkServerReady(): Promise<HealthReadyPayload> {
  const res = await apiClient.get<ApiResponse<HealthReadyPayload>>('/health/ready', {
    validateStatus: (s) => s === 200 || s === 503,
  });
  return res.data.data;
}

export async function pingServerLive(): Promise<boolean> {
  try {
    const res = await apiClient.get('/health/live', { timeout: 15000 });
    return res.status === 200;
  } catch {
    return false;
  }
}
