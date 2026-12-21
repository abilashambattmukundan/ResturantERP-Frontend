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

    if (!authenticated || currentAuthKind() !== 'staff') {
      setLoading(false);
      return () => {
        alive = false;
        window.removeEventListener('restaurant:auth-changed', syncAuthentication);
        window.removeEventListener('restaurant:unauthorized', syncAuthentication);
      };
    }

    Promise.all([getIdentityMe(), getApplicationAccess()])
      .then(([me, applications]) => {
        if (me.authProvider !== 'restaurant-erp' || me.isPlatformAdministrator) {
          throw new Error('This workspace requires a RestaurantERP-managed staff account.');
        }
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
  const authKind = currentAuthKind();
  if (authKind === 'platform-admin') return <Navigate to="/platform-admin" replace />;
  if (!authenticated || authKind !== 'staff') return <Navigate to="/signin" replace />;
  if (loading) return <div className="auth-state">Verifying RestaurantERP identity, organization membership and application subscription…</div>;
  if (error || !identity) {
    return <div className="auth-state"><h2>Workspace access unavailable</h2><p>{error || 'Your account has no active RestaurantERP membership.'}</p><button onClick={() => window.location.assign('/signin')}>Return to sign in</button></div>;
  }
  return <Outlet />;
}
