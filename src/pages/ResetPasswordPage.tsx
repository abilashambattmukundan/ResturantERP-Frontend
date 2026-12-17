import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiErrorMessage } from '../lib/api';
import { authTransport } from '../lib/auth';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (!token) return setError('This password reset link is incomplete.');
    if (password.length < 12) return setError('Use at least 12 characters for your new password.');
    if (password !== confirmation) return setError('The passwords do not match.');
    setBusy(true);
    try {
      await authTransport.post('/auth/staff/password/reset', { token, newPassword: password });
      setSubmitted(true);
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return <main className="signin"><section className="signin-card">
    <div className="brand-mark">R</div>
    <div className="eyebrow">ACCOUNT RECOVERY</div>
    <h1>Create a new password.</h1>
    {submitted ? <p>Your password has been changed. Sign in with your new RestaurantERP password.</p> : <form className="signin-credentials" onSubmit={submit}>
      <label htmlFor="new-password">New password</label>
      <input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} required />
      <label htmlFor="confirm-password">Confirm new password</label>
      <input id="confirm-password" type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} minLength={12} required />
      <button className="primary-button" type="submit" disabled={busy || !token}>{busy ? 'Updating…' : 'Update password'}</button>
    </form>}
    {error && <p role="alert" className="error-text">{error}</p>}
    <Link to="/signin">Back to sign in</Link>
  </section></main>;
}
