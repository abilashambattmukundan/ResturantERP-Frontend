import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { resolveApplicationCode } from './src/config/app-code';
import {
  validateApiBaseUrl,
  validatePlatformAdminBuildConfig,
} from './src/config/deployment-config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const appCode = resolveApplicationCode(env.VITE_APP_CODE);
  const apiBaseUrl = validateApiBaseUrl(env.VITE_API_BASE_URL, 'VITE_API_BASE_URL', mode);

  validatePlatformAdminBuildConfig({
    apiBaseUrl: env.VITE_PLATFORM_ADMIN_API_BASE_URL ?? '',
    tenantId: env.VITE_PLATFORM_ADMIN_ENTRA_TENANT_ID ?? '',
    clientId: env.VITE_PLATFORM_ADMIN_ENTRA_CLIENT_ID ?? '',
    authority: env.VITE_PLATFORM_ADMIN_ENTRA_AUTHORITY ?? '',
    scopes: env.VITE_ENTRA_ADMIN_SCOPES ?? '',
  }, mode);

  return {
    define: {
      'import.meta.env.VITE_APP_CODE': JSON.stringify(appCode),
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl),
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['pwa-192.svg', 'pwa-512.svg'],
        manifest: {
          name: 'RestaurantOS — RestaurantERP',
          short_name: 'RestaurantOS',
          description: 'Connected restaurant operations suite.',
          theme_color: '#080914',
          background_color: '#080914',
          display: 'standalone',
          orientation: 'any',
          icons: [
            { src: '/pwa-192.svg', sizes: '192x192', type: 'image/svg+xml', purpose: 'any maskable' },
            { src: '/pwa-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' },
          ],
        },
        workbox: {
          navigateFallback: '/index.html',
          globPatterns: ['**/*.{js,css,html,svg,woff2}'],
          runtimeCaching: [],
        },
        devOptions: { enabled: false },
      }),
    ],
    server: { host: '0.0.0.0' },
    build: { sourcemap: false },
  };
});
