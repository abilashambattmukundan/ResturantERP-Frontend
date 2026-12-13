import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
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
          { src: '/pwa-512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any maskable' }
        ]
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        runtimeCaching: []
      },
      devOptions: { enabled: false }
    })
  ],
  server: { host: '0.0.0.0' },
  build: { sourcemap: false }
});
