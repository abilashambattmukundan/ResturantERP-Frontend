import { useState } from 'react';
import { currentApp } from '../config/apps';
import { authConfigured, signIn } from '../lib/auth';
export function SignInPage() {
  const [error, setError] = useState('');
  async function beginSignIn() {
    setError('');
    try { await signIn(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Sign-in could not be started.'); }
  }
  return <main className="signin"><section className="signin-card">
    <div className="brand-mark">R</div><div className="eyebrow">RESTAURANTOS WORKFORCE ACCESS</div>
    <h1>Welcome back.</h1>
    <p>Sign in with your organization’s Microsoft Entra identity. Your effective organization membership, app entitlement, role and branch access are verified by the backend.</p>
    <button className="primary-button" disabled={!authConfigured} onClick={beginSignIn}>Continue with Microsoft Entra</button>
    {!authConfigured && <small>Entra is not configured for this app deployment. Set its tenant ID, client ID, authority and API scopes before enabling staff sign-in.</small>}
    {error && <p role="alert" className="error-text">{error}</p>}
    <small>Workspace: {currentApp.name}. Customer Online Ordering uses guest checkout and does not require staff sign-in.</small>
  </section></main>;
}
