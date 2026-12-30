import { ApiResponse, CategoryListMeta, PaginationMeta } from '../types/api';
import { Category, CategoryExpensesPayload } from '../types/domain';
import { apiClient } from './client';

export interface ListCategoriesParams {
  q?: string;
  includeArchived?: boolean;
  includeStats?: boolean;
  seasonYear?: number;
}

export interface CategoryExpensesParams {
  seasonYear?: number;
  from?: string;
  to?: string;
  paymentMode?: string;
  q?: string;
  page?: number;
  limit?: number;
  sortOrder?: 'asc' | 'desc';
}

export async function listCategories(
  params: ListCategoriesParams = {}
): Promise<{ items: Category[]; meta: CategoryListMeta }> {
  const query: Record<string, string | number> = {};
  if (params.q !== undefined && params.q.trim().length > 0) query.q = params.q.trim();
  if (params.includeArchived !== undefined) {
    query.includeArchived = params.includeArchived ? 'true' : 'false';
  }
  if (params.includeStats !== undefined) {
    query.includeStats = params.includeStats ? 'true' : 'false';
  }
  if (params.seasonYear) query.seasonYear = params.seasonYear;

  const res = await apiClient.get<ApiResponse<Category[], CategoryListMeta>>('/categories', {
    params: query,
  });
  return {
    items: res.data.data,
    meta: res.data.meta ?? {
      query: params.q || null,
      count: res.data.data.length,
      exactMatchExists: false,
      canCreateInline: false,
    },
  };
}

export async function createCategory(name: string): Promise<{ category: Category; message?: string }> {
  const res = await apiClient.post<ApiResponse<Category>>('/categories', { name });
  return { category: res.data.data, message: res.data.message };
}

export async function fetchCategoryExpenses(
  categoryId: string,
  params: CategoryExpensesParams = {}
): Promise<{ data: CategoryExpensesPayload; meta?: PaginationMeta }> {
  const res = await apiClient.get<ApiResponse<CategoryExpensesPayload, PaginationMeta>>(
    `/categories/${categoryId}/expenses`,
    { params }
  );
  return { data: res.data.data, meta: res.data.meta };
}

export async function renameCategory(categoryId: string, name: string): Promise<Category> {
  const res = await apiClient.patch<ApiResponse<Category>>(`/categories/${categoryId}`, { name });
  return res.data.data;
}

export async function archiveCategory(categoryId: string): Promise<Category> {
  const res = await apiClient.patch<ApiResponse<Category>>(`/categories/${categoryId}/archive`);
  return res.data.data;
}

export async function restoreCategory(categoryId: string): Promise<Category> {
  const res = await apiClient.patch<ApiResponse<Category>>(`/categories/${categoryId}/restore`);
  return res.data.data;
}
