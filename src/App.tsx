import { Navigate, Route, Routes } from 'react-router-dom';
import { currentApp } from './config/apps';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { DashboardPage } from './pages/DashboardPage';
import { ModulePage } from './pages/ModulePage';
import { SignInPage } from './pages/SignInPage';
import { OnlineOrderingPage } from './features/online-ordering/pages/OnlineOrderingPage';
export default function App() {
  if (currentApp.code === 'online-ordering') return <OnlineOrderingPage />;
  return <Routes>
    <Route path="/signin" element={<SignInPage />} />
    <Route element={<ProtectedRoute />}><Route element={<AppShell app={currentApp} />}>
      <Route index element={<DashboardPage app={currentApp} />} />
      <Route path="modules/:moduleId" element={<ModulePage app={currentApp} />} />
    </Route></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}
