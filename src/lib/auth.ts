import axios from 'axios';
import { PublicClientApplication, type AccountInfo, type AuthenticationResult, type Configuration } from '@azure/msal-browser';

const tenantId = import.meta.env.VITE_PLATFORM_ADMIN_ENTRA_TENANT_ID ?? '';
const clientId = import.meta.env.VITE_PLATFORM_ADMIN_ENTRA_CLIENT_ID ?? '';
const authority = import.meta.env.VITE_PLATFORM_ADMIN_ENTRA_AUTHORITY || (tenantId ? 'https://login.microsoftonline.com/' + tenantId : '');
const adminScopes = (import.meta.env.VITE_ENTRA_ADMIN_SCOPES ?? '')
  .split(',').map((value: string) => value.trim()).filter(Boolean);
const platformAdminApiBaseURL = (import.meta.env.VITE_PLATFORM_ADMIN_API_BASE_URL ?? '').trim();
export const platformAdminAuthConfigured = Boolean(
  tenantId && clientId && authority && adminScopes.length && platformAdminApiBaseURL,
);
export const authConfigured = platformAdminAuthConfigured;

const appOrigin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
const applicationCode = (): string => (import.meta.env.VITE_APP_CODE || 'management').trim().toLowerCase();
const config: Configuration = {
  auth: {
    clientId: clientId || '00000000-0000-0000-0000-000000000000',
    authority: authority || 'https://login.microsoftonline.com/common',
    redirectUri: appOrigin,
    postLogoutRedirectUri: appOrigin,
  },
  cache: { cacheLocation: 'sessionStorage', storeAuthStateInCookie: false },
};
export const msal = new PublicClientApplication(config);
const authTransport = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 25000,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'RestaurantERP' },
});

type StaffLoginResponse = { accessToken: string; expiresAtUtc: string };
export type AuthKind = 'staff' | 'platform-admin' | 'anonymous';
let staffAccessToken: string | null = null;
let staffAccessTokenExpiresAt = 0;
let staffSessionVersion = 0;

// Used only to partition client-side caches across different staff sign-ins.
export function currentStaffSessionVersion(): number {
  return staffSessionVersion;
}
let initialized = false;
let restorePromise: Promise<boolean> | null = null;

function publishAuthChange(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('restaurant:auth-changed'));
}

export async function initializePlatformAdminAuth(): Promise<void> {
  if (initialized || !platformAdminAuthConfigured) return;
  await msal.initialize();
  const result = await msal.handleRedirectPromise();
  if (result?.account) msal.setActiveAccount(result.account);
  // Do not silently activate a cached administrator account on a shared restaurant workstation.
  initialized = true;
}

export async function initializeAuthentication(): Promise<void> {
  await Promise.all([initializePlatformAdminAuth(), restoreStaffSession()]);
}

export function activeAccount(): AccountInfo | null {
  return platformAdminAuthConfigured ? msal.getActiveAccount() : null;
}

export function currentAuthKind(): AuthKind {
  if (staffAccessToken) return 'staff';
  if (activeAccount()) return 'platform-admin';
  return 'anonymous';
}

export function hasAuthenticatedSession(): boolean {
  return currentAuthKind() !== 'anonymous';
}

export async function signInStaff(email: string, password: string, applicationCode: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password || !applicationCode) throw new Error('Enter your work email and password.');
  const response = await authTransport.post<StaffLoginResponse>('/auth/staff/login', {
    email: normalizedEmail,
    password,
    applicationCode,
  });
  if (!response.data?.accessToken || !Number.isFinite(Date.parse(response.data.expiresAtUtc))) throw new Error('The RestaurantERP authentication service returned an invalid session.');
  staffAccessToken = response.data.accessToken;
  staffAccessTokenExpiresAt = Date.parse(response.data.expiresAtUtc);
  staffSessionVersion += 1;
  msal.setActiveAccount(null);
  publishAuthChange();
}

export async function refreshStaffSession(force = false): Promise<boolean> {
  if (!force && staffAccessToken && staffAccessTokenExpiresAt > Date.now() + 30000) return true;
  if (restorePromise) return restorePromise;
  restorePromise = authTransport.post<StaffLoginResponse>('/auth/staff/refresh', { applicationCode: applicationCode() })
    .then(({ data }) => {
      if (!data?.accessToken || !Number.isFinite(Date.parse(data.expiresAtUtc))) throw new Error('Invalid refreshed session response.');
      staffAccessToken = data.accessToken;
      staffAccessTokenExpiresAt = Date.parse(data.expiresAtUtc);
      publishAuthChange();
      return true;
    })
    .catch(() => {
      staffAccessToken = null;
      staffAccessTokenExpiresAt = 0;
      publishAuthChange();
      return false;
    })
    .finally(() => { restorePromise = null; });
  return restorePromise;
}

export async function restoreStaffSession(): Promise<boolean> {
  return refreshStaffSession(false);
}

export async function signInPlatformAdmin(): Promise<void> {
  if (!platformAdminAuthConfigured) throw new Error('Platform administrator Entra configuration is incomplete.');
  // Revoke a staff session when this deployment has a customer API configured.
  // A platform-only deployment must not call a customer endpoint to start Entra login.
  if (staffAccessToken || (import.meta.env.VITE_API_BASE_URL ?? '').trim()) {
    await authTransport.post('/auth/staff/logout', { applicationCode: applicationCode() });
  }
  staffAccessToken = null;
  staffAccessTokenExpiresAt = 0;
  publishAuthChange();
  await initializePlatformAdminAuth();
  await msal.loginRedirect({ scopes: adminScopes, prompt: 'select_account' });
}

export async function acquireStaffToken(): Promise<string | null> {
  if (!staffAccessToken || staffAccessTokenExpiresAt <= Date.now() + 30000) {
    await refreshStaffSession(false);
  }
  return staffAccessToken;
}

export async function acquirePlatformAdminToken(): Promise<string | null> {
  if (!platformAdminAuthConfigured) return null;
  await initializePlatformAdminAuth();
  const account = activeAccount();
  if (!account) return null;
  try {
    const result: AuthenticationResult = await msal.acquireTokenSilent({ scopes: adminScopes, account });
    return result.accessToken;
  } catch (error) {
    if (error && typeof error === 'object' && 'name' in error && String(error.name).includes('InteractionRequired')) {
      await msal.acquireTokenRedirect({ scopes: adminScopes, account });
      return null;
    }
    throw error;
  }
}

export async function signOut(): Promise<void> {
  if (staffAccessToken) {
    try { await authTransport.post('/auth/staff/logout', { applicationCode: applicationCode() }); }
    finally {
      staffAccessToken = null;
      staffAccessTokenExpiresAt = 0;
      publishAuthChange();
      window.location.assign('/signin');
    }
    return;
  }
  const account = activeAccount();
  if (account) {
    await msal.logoutRedirect({ account, postLogoutRedirectUri: appOrigin });
    return;
  }
  window.location.assign('/signin');
}

export function clearLocalSession(): void {
  if (!staffAccessToken) return;
  staffAccessToken = null;
  staffAccessTokenExpiresAt = 0;
  publishAuthChange();
}
