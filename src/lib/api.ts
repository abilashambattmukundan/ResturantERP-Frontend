import axios from 'axios';
import { acquireApiToken, clearLocalSession } from './auth';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 25000,
  headers: { 'Content-Type': 'application/json' },
});
api.interceptors.request.use(async (config) => {
  const token = await acquireApiToken();
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});
api.interceptors.response.use((response) => response, (error) => {
  const status = error?.response?.status;
  if (status === 401) {
    clearLocalSession();
    window.dispatchEvent(new CustomEvent('restaurant:unauthorized'));
  }
  if (status === 403) window.dispatchEvent(new CustomEvent('restaurant:forbidden'));
  return Promise.reject(error);
});
export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { detail?: string; title?: string; message?: string } | undefined;
    return data?.detail || data?.message || data?.title || error.message || 'The request could not be completed.';
  }
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

// Public requests never inherit staff or administrator credentials.
export const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 25000,
  headers: { 'Content-Type': 'application/json' },
});
