import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { currentAuthKind, hasAuthenticatedSession } from '../lib/auth';
import { getApplicationAccess, getIdentityMe, type IdentityMe } from '../lib/identity';
import { currentApp } from '../config/apps';

export function ProtectedRoute() {
  const [identity, setIdentity] = useState<IdentityMe | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(hasAuthenticatedSession);

  useEffect(() => {
    let alive = true;
    const syncAuthentication = () => setAuthenticated(hasAuthenticatedSession());
    window.addEventListener('restaurant:auth-changed', syncAuthentication);
    window.addEventListener('restaurant:unauthorized', syncAuthentication);

    if (!authenticated) {
      setLoading(false);
      return () => {
        alive = false;
        window.removeEventListener('restaurant:auth-changed', syncAuthentication);
        window.removeEventListener('restaurant:unauthorized', syncAuthentication);
      };
    }

    Promise.all([getIdentityMe(), getApplicationAccess()])
      .then(([me, applications]) => {
        const app = applications.find((item) => item.applicationCode === currentApp.code);
        if (!app?.isSubscriptionEffective) {
          throw new Error('This application does not have an active commercial subscription for this organization.');
        }
        if (alive) setIdentity(me);
      })
      .catch((reason: unknown) => {
        if (alive) setError(reason instanceof Error ? reason.message : 'Organization and application access could not be verified.');
      })
      .finally(() => { if (alive) setLoading(false); });

    return () => {
      alive = false;
      window.removeEventListener('restaurant:auth-changed', syncAuthentication);
      window.removeEventListener('restaurant:unauthorized', syncAuthentication);
    };
  }, [authenticated]);

  if (currentApp.code === 'online-ordering') return <Outlet />;
  if (!authenticated) return <Navigate to="/signin" replace />;
  if (loading) return <div className="auth-state">Verifying RestaurantERP identity, organization membership and application subscription…</div>;
  if (error || !identity) {
    return <div className="auth-state"><h2>Workspace access unavailable</h2><p>{error || 'Your account has no active RestaurantERP membership.'}</p><button onClick={() => window.location.assign('/signin')}>Return to sign in</button></div>;
  }
  const authKind = currentAuthKind();
  if (authKind === 'platform-admin' && !identity.isPlatformAdministrator) {
    return <div className="auth-state"><h2>Administrator access required</h2><p>This Entra identity is not authorized for platform administration.</p><button onClick={() => window.location.assign('/signin')}>Return to sign in</button></div>;
  }
  return <Outlet />;
}
