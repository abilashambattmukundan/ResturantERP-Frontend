/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />
interface ImportMetaEnv {
  readonly VITE_APP_CODE?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_ENTRA_TENANT_ID?: string;
  readonly VITE_ENTRA_CLIENT_ID?: string;
  readonly VITE_ENTRA_AUTHORITY?: string;
  readonly VITE_ENTRA_SCOPES?: string;
  readonly VITE_PUBLIC_BRANCH_ID?: string;
  readonly VITE_PUBLIC_GUEST_SERVICE_URL?: string;
}
interface ImportMeta { readonly env: ImportMetaEnv }
  readonly VITE_DEMO_ACCESS_ENABLED?: string;
  readonly VITE_DEMO_ACCOUNTS_JSON?: string;
