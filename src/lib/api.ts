import axios from 'axios';
import { acquirePlatformAdminToken, acquireStaffToken, clearLocalSession, refreshStaffSession } from './auth';

const baseURL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const defaultHeaders = { 'Content-Type': 'application/json', 'X-Requested-With': 'RestaurantERP' };

export const api = axios.create({ baseURL, timeout: 25000, headers: defaultHeaders });
api.interceptors.request.use(async (config) => {
  // Restaurant APIs accept only RestaurantERP-issued staff sessions.
  const token = await acquireStaffToken();
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});
api.interceptors.response.use((response) => response, async (error) => {
  const status = error?.response?.status;
  const request = error?.config as (typeof error.config & { _restaurantRetried?: boolean }) | undefined;
  if (status === 401 && request && !request._restaurantRetried) {
    request._restaurantRetried = true;
    if (await refreshStaffSession(true)) return api.request(request);
    clearLocalSession();
    window.dispatchEvent(new CustomEvent('restaurant:unauthorized'));
  }
  if (status === 403) window.dispatchEvent(new CustomEvent('restaurant:forbidden'));
  return Promise.reject(error);
});

const platformAdminBaseURL = (import.meta.env.VITE_PLATFORM_ADMIN_API_BASE_URL ?? '').trim();
export const platformAdminApi = axios.create({ baseURL: platformAdminBaseURL || undefined, timeout: 25000, headers: defaultHeaders });
platformAdminApi.interceptors.request.use(async (config) => {
  // Never fall back to the customer API: Entra credentials belong only on the provisioner API.
  if (!platformAdminBaseURL) throw new Error('The dedicated platform administrator API URL is not configured.');
  const token = await acquirePlatformAdminToken();
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});

export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { detail?: string; title?: string; message?: string } | undefined;
    return data?.detail || data?.message || data?.title || error.message || 'The request could not be completed.';
  }
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

// Public requests never inherit staff or administrator credentials.
export const publicApi = axios.create({ baseURL, timeout: 25000, headers: defaultHeaders });
