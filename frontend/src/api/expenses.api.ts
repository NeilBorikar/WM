import { ApiResponse, PaginationMeta } from '../types/api';
import { Expense, ExpenseListPayload, PaymentMode } from '../types/domain';
import { apiClient } from './client';

export interface ListExpensesParams {
  categoryId?: string;
  seasonYear?: number;
  from?: string;
  to?: string;
  paymentMode?: PaymentMode;
  addedBy?: string;
  q?: string;
  groupBy?: 'none' | 'date';
  page?: number;
  limit?: number;
  sortOrder?: 'asc' | 'desc';
  includeDeleted?: boolean;
}

export interface CreateExpenseInput {
  categoryId?: string;
  categoryName?: string;
  itemName: string;
  amount: number;
  quantity?: number | null;
  unit?: string | null;
  expenseDate?: string;
  seasonYear?: number;
  paymentMode?: PaymentMode;
  vendorName?: string | null;
  notes?: string | null;
}

export interface UpdateExpenseInput extends Partial<CreateExpenseInput> {}

export async function listExpenses(
  params: ListExpensesParams = {}
): Promise<{ data: ExpenseListPayload; meta?: PaginationMeta }> {
  const query: Record<string, string | number> = {};
  if (params.categoryId) query.categoryId = params.categoryId;
  if (params.seasonYear) query.seasonYear = params.seasonYear;
  if (params.from) query.from = params.from;
  if (params.to) query.to = params.to;
  if (params.paymentMode) query.paymentMode = params.paymentMode;
  if (params.addedBy) query.addedBy = params.addedBy;
  if (params.q?.trim()) query.q = params.q.trim();
  if (params.groupBy) query.groupBy = params.groupBy;
  if (params.page) query.page = params.page;
  if (params.limit) query.limit = params.limit;
  if (params.sortOrder) query.sortOrder = params.sortOrder;
  if (params.includeDeleted !== undefined) {
    query.includeDeleted = params.includeDeleted ? 'true' : 'false';
  }

  const res = await apiClient.get<ApiResponse<ExpenseListPayload, PaginationMeta>>('/expenses', {
    params: query,
  });
  return { data: res.data.data, meta: res.data.meta };
}

export async function createExpense(input: CreateExpenseInput): Promise<Expense> {
  const res = await apiClient.post<ApiResponse<Expense>>('/expenses', input);
  return res.data.data;
}

export async function updateExpense(expenseId: string, input: UpdateExpenseInput): Promise<Expense> {
  const res = await apiClient.patch<ApiResponse<Expense>>(`/expenses/${expenseId}`, input);
  return res.data.data;
}

export async function deleteExpense(expenseId: string): Promise<Expense> {
  const res = await apiClient.delete<ApiResponse<Expense>>(`/expenses/${expenseId}`);
  return res.data.data;
}

export async function restoreExpense(expenseId: string): Promise<Expense> {
  const res = await apiClient.patch<ApiResponse<Expense>>(`/expenses/${expenseId}/restore`);
  return res.data.data;
}

export async function downloadExpensesCsv(params: {
  categoryId?: string;
  seasonYear?: number;
  from?: string;
  to?: string;
  paymentMode?: PaymentMode;
}): Promise<string> {
  const res = await apiClient.get<string>('/expenses/export/csv', {
    params,
    responseType: 'text',
  });
  return res.data;
}
