import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiErrorMessage, platformAdminApi } from '../lib/api';
import { currentAuthKind, signOut } from '../lib/auth';
import { CustomerPurchaseSigningKeyManager } from '../features/platform-admin/CustomerPurchaseSigningKeyManager';

type PlatformAdminIdentity = {
  userId: string;
  displayName?: string;
  email?: string;
  roles: string[];
  permissions: string[];
};

export function PlatformAdminPage() {
  const [identity, setIdentity] = useState<PlatformAdminIdentity | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    if (currentAuthKind() !== 'platform-admin') {
      setLoading(false);
      return () => { alive = false; };
    }
    platformAdminApi.get<PlatformAdminIdentity>('/platform/identity/me')
      .then(({ data }) => {
        if (!data.roles?.includes('SystemProvisioner')) {
          throw new Error('This Entra identity is not assigned the SystemProvisioner role.');
        }
        if (alive) setIdentity(data);
      })
      .catch((reason: unknown) => {
        if (alive) setError(apiErrorMessage(reason));
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  if (currentAuthKind() !== 'platform-admin') return <main className="signin"><section className="signin-card"><h1>Administrator sign-in required</h1><p>Use the dedicated Entra administrator sign-in.</p><Link to="/signin">Continue to sign in</Link></section></main>;
  return <main className="platform-admin-shell">
    <header className="platform-admin-header">
      <div className="platform-admin-brand">
        <div className="brand-mark">R</div>
        <div>
          <div className="eyebrow">RESTAURANTERP PLATFORM CONTROL</div>
          <h1>Platform administration</h1>
        </div>
      </div>
      <button className="platform-admin-signout" type="button" onClick={() => { void signOut(); }}>Sign out</button>
    </header>
    {loading ? (
      <section className="platform-admin-card"><p>Verifying administrator identity and assigned permissions…</p></section>
    ) : error ? (
      <section className="platform-admin-card"><p role="alert" className="error-text">{error}</p></section>
    ) : identity ? (
      <>
        <section className="platform-admin-identity">
          <div>
            <span>Authenticated operator</span>
            <strong>{identity.displayName || identity.email || identity.userId}</strong>
          </div>
          <div>
            <span>Assigned roles</span>
            <strong>{identity.roles.join(', ')}</strong>
          </div>
          <div>
            <span>Platform permissions</span>
            <strong>{identity.permissions.join(', ') || 'No permissions assigned'}</strong>
          </div>
        </section>
        <CustomerPurchaseSigningKeyManager />
      </>
    ) : (
      <section className="platform-admin-card"><p className="error-text">Administrator identity could not be verified.</p></section>
    )}
  </main>;
}
