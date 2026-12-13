import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { activeAccount, authConfigured } from '../lib/auth';
import { getIdentityMe, type IdentityMe } from '../lib/identity';
import { currentApp } from '../config/apps';
export function ProtectedRoute() {
  const [identity, setIdentity] = useState<IdentityMe | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    if (!authConfigured || !activeAccount()) { setLoading(false); return () => { alive = false; }; }
    getIdentityMe().then((value) => { if (alive) setIdentity(value); })
      .catch((reason: unknown) => { if (alive) setError(reason instanceof Error ? reason.message : 'Access could not be verified.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  if (currentApp.code === 'online-ordering') return <Outlet />;
  if (!authConfigured || !activeAccount()) return <Navigate to="/signin" replace />;
  if (loading) return <div className="auth-state">Verifying organization membership and branch access…</div>;
  if (error || !identity) return <div className="auth-state"><h2>Workspace access unavailable</h2><p>{error || 'Your account has no active RestaurantERP membership.'}</p><button onClick={() => window.location.assign('/signin')}>Return to sign in</button></div>;
  return <Outlet />;
}
