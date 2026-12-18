import { useState } from 'react';
import { apiErrorMessage } from '../../../lib/api';
import {
  guestOrderingService,
  type GuestServiceRequestResponse,
  type GuestServiceRequestType,
} from '../services/guest-ordering-api';

export function GuestServiceRequestPage() {
  // URL fragments are not sent in HTTP requests or referrer headers.
  const guestToken = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token') ?? '';
  const [requestType, setRequestType] = useState<GuestServiceRequestType>('Assistance');
  const [guestName, setGuestName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<GuestServiceRequestResponse | null>(null);

  const tokenIsValid = guestToken.length >= 32 && guestToken.length <= 128;

  const submit = async () => {
    if (requestType === 'Other' && !note.trim()) {
      setError('Add a short note when selecting Other.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const result = await guestOrderingService.createServiceRequest({
        guestToken,
        requestType,
        guestName: guestName.trim() || null,
        note: note.trim() || null,
      });
      setCreated(result);
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="feature-page guest-service-request-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />TABLE SERVICE</div>
          <h1>How can we help?</h1>
          <p>Send a request directly to the team serving your table.</p>
        </div>
      </div>

      {!tokenIsValid ? (
        <section className="feature-panel">
          <h2>Invalid table QR link</h2>
          <p className="error-text">Scan the QR code displayed at your table or ask a team member for help.</p>
        </section>
      ) : created ? (
        <section className="feature-panel">
          <div className="status-pill">Request sent</div>
          <h2>Your request is with our team.</h2>
          <p>Table {created.tableCode} · {created.requestType}</p>
          <p>Request reference: <code>{created.id.slice(0, 8).toUpperCase()}</code></p>
          <button className="primary-action" onClick={() => { setCreated(null); setNote(''); setRequestType('Assistance'); }}>
            Send another request
          </button>
        </section>
      ) : (
        <section className="feature-panel">
          <div className="form-grid">
            <label>
              What do you need?
              <select value={requestType} onChange={event => setRequestType(event.target.value as GuestServiceRequestType)}>
                <option value="Assistance">Assistance</option>
                <option value="Water">Water</option>
                <option value="Bill">Bill</option>
                <option value="Cleaning">Cleaning</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <label>
              Your name (optional)
              <input maxLength={80} value={guestName} onChange={event => setGuestName(event.target.value)} placeholder="Name" />
            </label>
            <label className="span-two">
              Additional details{requestType === 'Other' ? ' (required)' : ' (optional)'}
              <textarea rows={3} maxLength={500} value={note} onChange={event => setNote(event.target.value)} placeholder="Tell us what you need…" />
            </label>
          </div>
          {error && <p className="error-text" role="alert">{error}</p>}
          <button className="primary-action" disabled={submitting} onClick={() => void submit()}>
            {submitting ? 'Sending request…' : 'Send request to staff'}
          </button>
          <p className="muted">No sign-in is required. Your request will be routed to the Waiter team for this table.</p>
        </section>
      )}
    </main>
  );
}
