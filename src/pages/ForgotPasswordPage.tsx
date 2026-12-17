import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiErrorMessage } from '../lib/api';
import { authTransport } from '../lib/auth';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await authTransport.post('/auth/staff/password/forgot', { email: email.trim().toLowerCase() });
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
    <h1>Reset your password.</h1>
    {submitted ? <p>If an active RestaurantERP account matches that email, password reset instructions will be sent.</p> : <>
      <p>Enter your RestaurantERP work email. For security, this page does not reveal whether an account exists.</p>
      <form className="signin-credentials" onSubmit={submit}>
        <label htmlFor="recovery-email">Work email</label>
        <input id="recovery-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <button className="primary-button" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Send reset instructions'}</button>
      </form>
    </>}
    {error && <p role="alert" className="error-text">{error}</p>}
    <Link to="/signin">Back to sign in</Link>
  </section></main>;
}
