import { ApiResponse } from '../types/api';
import {
  CategoryBreakdownPayload,
  DailyTrendPayload,
  MandalRevenueItem,
  PnLSummary,
  YearlyComparisonPayload,
} from '../types/domain';
import { apiClient } from './client';

export interface AnalyticsFilterParams {
  seasonYear?: number;
  from?: string;
  to?: string;
}

export async function fetchPnLSummary(params: AnalyticsFilterParams = {}): Promise<PnLSummary> {
  const res = await apiClient.get<ApiResponse<PnLSummary>>('/analytics/pnl', { params });
  return res.data.data;
}

export async function fetchCategoryBreakdown(
  params: AnalyticsFilterParams = {}
): Promise<CategoryBreakdownPayload> {
  const res = await apiClient.get<ApiResponse<CategoryBreakdownPayload>>('/analytics/categories', {
    params,
  });
  return res.data.data;
}

export async function fetchDailyTrend(
  params: AnalyticsFilterParams = {}
): Promise<DailyTrendPayload> {
  const res = await apiClient.get<ApiResponse<DailyTrendPayload>>('/analytics/daily-trend', {
    params,
  });
  return res.data.data;
}

export async function fetchYearlyComparison(): Promise<YearlyComparisonPayload> {
  const res = await apiClient.get<ApiResponse<YearlyComparisonPayload>>('/analytics/yearly');
  return res.data.data;
}

export async function fetchMandalRevenue(seasonYear?: number): Promise<MandalRevenueItem[]> {
  const res = await apiClient.get<ApiResponse<MandalRevenueItem[]>>('/analytics/revenue/mandals', {
    params: seasonYear ? { seasonYear } : undefined,
  });
  return res.data.data;
}
