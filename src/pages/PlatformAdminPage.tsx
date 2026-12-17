import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiErrorMessage, platformAdminApi } from '../lib/api';
import { currentAuthKind, signOut } from '../lib/auth';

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
        if (!data.roles?.includes('PlatformAdministrator')) {
          throw new Error('This Entra identity is not assigned the PlatformAdministrator role.');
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
  return <main className="signin"><section className="signin-card">
    <div className="brand-mark">R</div>
    <div className="eyebrow">RESTAURANTERP PLATFORM CONTROL</div>
    <h1>Platform administration</h1>
    {loading ? <p>Verifying administrator identity and assigned permissions…</p> : error ? <p role="alert" className="error-text">{error}</p> : identity ? <>
      <p>Administrator identity verified{identity.displayName ? ' for ' + identity.displayName : ''}.</p>
      <p>Assigned roles: {identity.roles.join(', ')}</p>
      <p>Platform permissions: {identity.permissions.join(', ') || 'No permissions assigned'}</p>
    </> : <p className="error-text">Administrator identity could not be verified.</p>}
    <button className="primary-button" type="button" onClick={() => { void signOut(); }}>Sign out</button>
  </section></main>;
}
