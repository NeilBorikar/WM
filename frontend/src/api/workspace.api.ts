import { ApiResponse } from '../types/api';
import { Workspace } from '../types/domain';
import { apiClient } from './client';

export async function fetchWorkspace(): Promise<Workspace> {
  const res = await apiClient.get<ApiResponse<Workspace>>('/workspace');
  return res.data.data;
}

export async function updateWorkspaceSettings(input: {
  defaultSeasonYear: number;
}): Promise<Workspace> {
  const res = await apiClient.patch<ApiResponse<Workspace>>('/workspace/settings', input);
  return res.data.data;
}
