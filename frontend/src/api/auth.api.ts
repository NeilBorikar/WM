import { ApiResponse } from '../types/api';
import { AuthSessionPayload, TeamPayload, User, Workspace } from '../types/domain';
import { apiClient } from './client';

export interface LoginBizFolioInput {
  phone: string;
  password: string;
}

export interface RegisterBizFolioInput {
  name: string;
  workshopName: string;
  phone: string;
  password: string;
  area?: string;
  city?: string;
}

export async function loginWithBizFolio(input: LoginBizFolioInput): Promise<AuthSessionPayload> {
  const res = await apiClient.post<ApiResponse<AuthSessionPayload>>('/auth/login-bizfolio', input);
  return res.data.data;
}

export async function registerViaBizFolio(
  input: RegisterBizFolioInput
): Promise<AuthSessionPayload> {
  const res = await apiClient.post<ApiResponse<AuthSessionPayload>>('/auth/register', input);
  return res.data.data;
}

export async function fetchMe(): Promise<{ user: User; ownerId: string; workspace: Workspace }> {
  const res = await apiClient.get<
    ApiResponse<{ user: User; ownerId: string; workspace: Workspace }>
  >('/auth/me');
  return res.data.data;
}

export async function fetchTeam(): Promise<TeamPayload> {
  const res = await apiClient.get<ApiResponse<TeamPayload>>('/auth/team');
  return res.data.data;
}
