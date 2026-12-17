import { Navigate, Route, Routes } from 'react-router-dom';
import { currentApp } from './config/apps';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePage } from './pages/ModulePage';
import { SignInPage } from './pages/SignInPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { PlatformAdminPage } from './pages/PlatformAdminPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { OnlineOrderingPage } from './features/online-ordering/pages/OnlineOrderingPage';
import { TokenDisplayKioskPage } from './features/token-display/pages/TokenDisplayKioskPage';
export default function App() {
  if (currentApp.code === 'online-ordering') return <OnlineOrderingPage />;
  return <Routes>
    <Route path="/signin" element={<SignInPage />} />
    <Route path="/platform-admin" element={<PlatformAdminPage />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    {currentApp.code === 'token-display' && <Route path="/kiosk" element={<TokenDisplayKioskPage />} />}
    <Route element={<ProtectedRoute />}><Route element={<AppShell app={currentApp} />}>
      <Route index element={<DashboardPage app={currentApp} />} />
      <Route path="modules/:moduleId" element={<ModulePage app={currentApp} />} />
    </Route></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
