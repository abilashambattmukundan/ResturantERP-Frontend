import type { ReactNode } from 'react';
import { Navigate, Route, Routes, Link, useParams } from 'react-router-dom';
import type { AppDefinition } from '../../config/apps';
import { AppShell } from '../../components/AppShell';
import { ProtectedRoute } from '../../components/ProtectedRoute';
import { SignInPage } from '../../pages/SignInPage';
import { PlatformAdminPage } from '../../pages/PlatformAdminPage';
import { LandingPage } from '../../pages/LandingPage';
import { WorkspaceDashboard } from './WorkspaceDashboard';
import { GenericModulePage } from './GenericModulePage';

function ModuleRoute({ app, renderModule, dashboard }: { app: AppDefinition; renderModule: (moduleId: string) => ReactNode; dashboard?: ReactNode }) {
  const { moduleId } = useParams();
  const module = app.modules.find((item) => item.id === moduleId);
  if (!module) return <section className="work-panel"><h2>Module not found</h2><Link to="/">Return to workspace</Link></section>;
  if (moduleId === 'overview') return <>{dashboard ?? <WorkspaceDashboard app={app} />}</>;
  return <>{renderModule(moduleId ?? '') ?? <GenericModulePage app={app} module={module} />}</>;
}

export function AppFrame({ app, renderModule, dashboard }: { app: AppDefinition; renderModule: (moduleId: string) => ReactNode; dashboard?: ReactNode }) {
  return <Routes>
    <Route path="/home" element={<LandingPage app={app} />} />
    <Route path="/signin" element={<SignInPage />} />
    <Route path="/platform-admin" element={<PlatformAdminPage />} />
    <Route element={<ProtectedRoute />}>
      <Route element={<AppShell app={app} />}>
        <Route index element={dashboard ?? <WorkspaceDashboard app={app} />} />
        <Route path="modules/:moduleId" element={<ModuleRoute app={app} renderModule={renderModule} dashboard={dashboard} />} />
      </Route>
    </Route>
    <Route path="*" element={<Navigate to="/home" replace />} />
  </Routes>;
}
