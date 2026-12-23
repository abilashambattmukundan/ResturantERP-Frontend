import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import { resolveApplicationCode } from './config/app-code';
import { initializeAuthentication } from './lib/auth';
import './styles.css';

async function loadApplication() {
  const appCode = resolveApplicationCode(import.meta.env.VITE_APP_CODE);
  if (appCode === 'hrms') return import('./apps/hrms/App');
  if (appCode === 'pos') return import('./apps/pos/App');
  if (appCode === 'waiter') return import('./apps/waiter/App');
  if (appCode === 'kitchen') return import('./apps/kitchen/App');
  if (appCode === 'token-display') return import('./apps/token-display/App');
  if (appCode === 'online-ordering') return import('./apps/online-ordering/App');
  if (appCode === 'operations') return import('./apps/operations/App');
  return import('./apps/management/App');
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15000, refetchOnWindowFocus: true } },
});

async function start() {
  const appCode = resolveApplicationCode(import.meta.env.VITE_APP_CODE);
  // Guest checkout must not trigger staff refresh or administrator identity traffic.
  if (appCode !== 'online-ordering') await initializeAuthentication();
  const application = await loadApplication();
  registerSW({ immediate: true });
  const App = application.default;
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter><App /></BrowserRouter>
      </QueryClientProvider>
    </React.StrictMode>,
  );
}

void start();
