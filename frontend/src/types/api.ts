export interface ApiResponse<T, M = Record<string, unknown>> {
  success: boolean;
  message?: string;
  data: T;
  meta?: M;
}

export interface ApiErrorPayload {
  success: false;
  code?: string;
  message?: string;
  requestId?: string;
  details?: Array<{ field: string; message: string }>;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface CategoryListMeta {
  query: string | null;
  count: number;
  exactMatchExists: boolean;
  canCreateInline: boolean;
}
