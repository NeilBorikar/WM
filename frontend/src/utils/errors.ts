import axios from 'axios';
import { ApiErrorPayload } from '../types/api';

export interface ParsedApiError {
  status?: number;
  code?: string;
  message: string;
  requestId?: string;
  isNetworkError: boolean;
  isTimeout: boolean;
}

export function parseApiError(err: unknown): ParsedApiError {
  if (axios.isAxiosError<ApiErrorPayload>(err)) {
    const isTimeout = err.code === 'ECONNABORTED';
    const isNetworkError = !err.response;
    const data = err.response?.data;

    if (isTimeout) {
      return {
        isNetworkError: true,
        isTimeout: true,
        code: 'TIMEOUT',
        message: 'Server is waking up (taking longer than usual). Please tap retry in a few seconds.',
      };
    }

    if (isNetworkError) {
      return {
        isNetworkError: true,
        isTimeout: false,
        code: 'NETWORK_ERROR',
        message: 'Unable to reach the Expense Sculptor server. Check your internet connection and retry.',
      };
    }

    return {
      status: err.response?.status,
      code: data?.code,
      requestId: data?.requestId,
      isNetworkError: false,
      isTimeout: false,
      message: data?.message || err.message || 'Something went wrong. Please try again.',
    };
  }

  if (err instanceof Error) {
    return { isNetworkError: false, isTimeout: false, message: err.message };
  }

  return {
    isNetworkError: false,
    isTimeout: false,
    message: 'Unexpected error occurred. Please try again.',
  };
}
