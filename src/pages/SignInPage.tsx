import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { currentApp } from '../config/apps';
import { apiErrorMessage } from '../lib/api';
import { demoAccounts } from '../lib/demo-access';
import { currentAuthKind, platformAdminAuthConfigured, signInPlatformAdmin, signInStaff } from '../lib/auth';

type SignInMode = 'staff' | 'platform-admin';

export function SignInPage() {
  const [mode, setMode] = useState<SignInMode>('staff');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const kind = currentAuthKind();
    if (kind === 'platform-admin') navigate('/platform-admin', { replace: true });
    else if (kind === 'staff') navigate('/', { replace: true });
  }, [navigate]);

  async function submitStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signInStaff(email, password, currentApp.code);
      navigate('/', { replace: true });
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  function useDemoAccount(account: (typeof demoAccounts)[number]) {
    setMode('staff');
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  }

  async function beginPlatformAdminSignIn() {
    setError('');
    setBusy(true);
    try {
      await signInPlatformAdmin();
    } catch (reason) {
      setError(apiErrorMessage(reason));
      setBusy(false);
    }
  }

  return <main className="signin"><section className="signin-card">
    <Link to="/home" className="signin-home-link">← Back to RestaurantOS home</Link>
    <div className="brand-mark">R</div>
    <div className="eyebrow">RESTAURANTERP WORKSPACE ACCESS</div>
    <h1>Welcome back.</h1>
    <p>Choose the account type you use to access RestaurantERP.</p>
    <div className="signin-mode-switch" role="tablist" aria-label="Account type">
      <button type="button" role="tab" aria-selected={mode === 'staff'} className={mode === 'staff' ? 'active' : ''} onClick={() => { setMode('staff'); setError(''); }}>
        Restaurant team
      </button>
      <button type="button" role="tab" aria-selected={mode === 'platform-admin'} className={mode === 'platform-admin' ? 'active' : ''} onClick={() => { setMode('platform-admin'); setError(''); }}>
        Platform administrator
      </button>
    </div>

    {mode === 'staff' ? <>
      <form className="signin-credentials" onSubmit={submitStaff}>
        <label htmlFor="staff-email">Work email</label>
        <input id="staff-email" name="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <label htmlFor="staff-password">Password</label>
        <input id="staff-password" name="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to RestaurantERP'}</button>
        <small>Restaurant owners, managers and employees use accounts created and managed by their organization.</small>
        <Link to="/forgot-password">Forgot password?</Link>
      </form>

      {demoAccounts.length > 0 && <section className="signin-demo" aria-labelledby="signin-demo-title">
        <div className="signin-demo-heading">
          <span className="signin-demo-kicker">SANDBOX ACCESS</span>
          <h2 id="signin-demo-title">Explore the demo</h2>
          <p>Choose a workspace role to fill the demo sign-in form. You will still sign in through the normal secure authentication service.</p>
        </div>
        <div className="signin-demo-list">
          {demoAccounts.map((account) => <article className="signin-demo-account" key={account.email}>
            <div className="signin-demo-account-copy">
              <span>{account.role}</span>
              <strong>{account.label}</strong>
              {account.description && <small>{account.description}</small>}
            </div>
            <button type="button" onClick={() => useDemoAccount(account)} disabled={busy}>Use demo account</button>
          </article>)}
        </div>
        <small className="signin-demo-warning">Demo credentials are public in this sandbox deployment. Do not enable this on production accounts or real customer data.</small>
      </section>}
    </> : <div className="signin-admin">
      <p>Restricted access for authorized RestaurantERP platform administrators. Restaurant owners and employees must use their RestaurantERP account.</p>
      <button className="primary-button" type="button" disabled={busy || !platformAdminAuthConfigured} onClick={beginPlatformAdminSignIn}>
        {busy ? 'Redirecting…' : 'Continue with Microsoft Entra'}
      </button>
      {!platformAdminAuthConfigured && <small>Platform administrator identity configuration is unavailable in this deployment.</small>}
    </div>}

    {error && <p role="alert" className="error-text">{error}</p>}
    <small>Workspace: {currentApp.name}. Customer Online Ordering remains available to guests without sign-in.</small>
  </section></main>;
}
