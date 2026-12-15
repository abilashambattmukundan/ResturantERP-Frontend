import { PublicClientApplication, type AccountInfo, type AuthenticationResult, type Configuration } from '@azure/msal-browser';

const tenantId = import.meta.env.VITE_ENTRA_TENANT_ID ?? '';
const clientId = import.meta.env.VITE_ENTRA_CLIENT_ID ?? '';
const authority = import.meta.env.VITE_ENTRA_AUTHORITY || (tenantId ? 'https://login.microsoftonline.com/' + tenantId : '');
const scopes = (import.meta.env.VITE_ENTRA_SCOPES ?? '').split(',').map((value) => value.trim()).filter(Boolean);
export const authConfigured = Boolean(tenantId && clientId && authority && scopes.length);
const appOrigin = typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
const config: Configuration = {
  auth: { clientId: clientId || '00000000-0000-0000-0000-000000000000', authority: authority || 'https://login.microsoftonline.com/common', redirectUri: appOrigin, postLogoutRedirectUri: appOrigin },
  cache: { cacheLocation: 'sessionStorage', storeAuthStateInCookie: false },
};
export const msal = new PublicClientApplication(config);
let initialized = false;
export async function initializeAuth(): Promise<void> {
  if (initialized) return;
  await msal.initialize();
  const result = await msal.handleRedirectPromise();
  if (result?.account) msal.setActiveAccount(result.account);
  if (!msal.getActiveAccount()) {
    const account = msal.getAllAccounts()[0];
    if (account) msal.setActiveAccount(account);
  }
  initialized = true;
}
export function activeAccount(): AccountInfo | null { return authConfigured ? msal.getActiveAccount() : null; }
export async function signIn(): Promise<void> {
  if (!authConfigured) throw new Error('Microsoft Entra configuration is incomplete for this application.');
  await initializeAuth();
  await msal.loginRedirect({ scopes, prompt: 'select_account' });
}
export async function acquireStaffToken(): Promise<string | null> {
  if (!authConfigured) return null;
  await initializeAuth();
  const account = activeAccount();
  if (!account) return null;
  try {
    const result: AuthenticationResult = await msal.acquireTokenSilent({ scopes, account });
    return result.accessToken;
  } catch (error) {
    if (error && typeof error === 'object' && 'name' in error && String(error.name).includes('InteractionRequired')) {
      await msal.acquireTokenRedirect({ scopes, account });
      return null;
    }
    throw error;
  }
}
export async function signOut(): Promise<void> {
  const account = activeAccount();
  await msal.logoutRedirect({ account: account ?? undefined, postLogoutRedirectUri: appOrigin });
}
