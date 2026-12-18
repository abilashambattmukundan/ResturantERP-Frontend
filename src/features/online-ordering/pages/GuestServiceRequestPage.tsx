import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiErrorMessage } from '../../../lib/api';
import { guestOrderingService, type GuestServiceRequestResponse } from '../services/guest-ordering-api';

export function GuestServiceRequestPage() {
  const [params] = useSearchParams();
  const branchId = params.get('branchId') ?? '';
  const qrIdentifier = params.get('qr') ?? params.get('qrIdentifier') ?? '';
  const [requestType, setRequestType] = useState<'Assistance'|'Water'|'Bill'|'Cutlery'|'Other'>('Assistance');
  const [guestName, setGuestName] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<GuestServiceRequestResponse | null>(null);
  const ready = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(branchId) && qrIdentifier.trim().length > 0;

  const submit = async () => {
    setSubmitting(true);
    setError('');
    try {
      const result = await guestOrderingService.createServiceRequest(branchId, {
        qrIdentifier,
        requestType,
        guestName: guestName.trim() || null,
        message: message.trim() || null,
      });
      setCreated(result);
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setSubmitting(false);
    }
  };

  return <main className="feature-page guest-service-request-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>TABLE SERVICE</div><h1>How can we help?</h1><p>Send a request directly to the team serving your table.</p></div></div>
    {!ready ? <section className="feature-panel"><h2>Invalid table QR link</h2><p className="error-text">Scan the QR code displayed at your table or ask a team member for help.</p></section>
      : created ? <section className="feature-panel"><div className="status-pill">Request sent</div><h2>Your request is with our team.</h2><p>Table {created.tableCode} · {created.requestType}</p><p>Request reference: <code>{created.id.slice(0,8).toUpperCase()}</code></p><button className="primary-action" onClick={()=>{setCreated(null);setMessage('');setRequestType('Assistance');}}>Send another request</button></section>
      : <section className="feature-panel">
        <div className="form-grid">
          <label>What do you need?<select value={requestType} onChange={e=>setRequestType(e.target.value as typeof requestType)}><option value="Assistance">Assistance</option><option value="Water">Water</option><option value="Bill">Bill</option><option value="Cutlery">Cutlery</option><option value="Other">Other</option></select></label>
          <label>Your name (optional)<input maxLength={80} value={guestName} onChange={e=>setGuestName(e.target.value)} placeholder="Name"/></label>
          <label className="span-two">Additional details (optional)<textarea rows={3} maxLength={500} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Tell us what you need…"/></label>
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="primary-action" disabled={submitting} onClick={()=>void submit()}>{submitting?'Sending request…':'Send request to staff'}</button>
        <p className="muted">No sign-in is required. Your request will be routed to the Waiter team for this table.</p>
      </section>}
  </main>;
}
