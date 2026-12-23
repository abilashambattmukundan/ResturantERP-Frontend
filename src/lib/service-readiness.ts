import axios from 'axios';

export type ServiceReadiness = {
  status: 'ready';
};

export function buildReadinessUrl(apiBaseUrl: string, origin: string): string {
  const apiBase = new URL(apiBaseUrl || '/api/v1', origin);
  const normalizedPath = apiBase.pathname.replace(/\/+$/, '');
  apiBase.pathname = normalizedPath.replace(/\/api\/v1$/i, '') || '/';
  apiBase.search = '';
  apiBase.hash = '';

  const root = apiBase.toString().replace(/\/$/, '');
  return root + '/health/ready';
}

export async function checkServiceReadiness(): Promise<ServiceReadiness> {
  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').trim();
  const url = buildReadinessUrl(apiBaseUrl, window.location.origin);
  const { data } = await axios.get<ServiceReadiness>(url, {
    timeout: 5000,
    withCredentials: false,
    headers: { Accept: 'application/json' },
  });

  if (data.status?.toLowerCase() !== 'ready') {
    throw new Error('The backend is not ready.');
  }

  return { status: 'ready' };
}
