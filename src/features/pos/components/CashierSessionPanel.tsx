import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { endpoints } from '../../../lib/endpoints';

type Movement = { id: string; type: 'PaidIn' | 'PaidOut'; amount: number; reason: string; occurredAtUtc: string };
type Session = {
  id: string; branchId: string; registerId: string; registerCode: string; registerName: string; openingFloat: number; cashSales: number; paidIn: number; paidOut: number;
  expectedClosingCash: number; actualClosingCash: number | null; cashVariance: number | null;
  currencyCode: string; openedAtUtc: string; closedAtUtc: string | null; isOpen: boolean; movements: Movement[];
};
const money = (value: number, currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);

export function CashierSessionPanel({ registerId }: { registerId: string }) {
  const branchId = useCurrentBranchId();
  const client = useQueryClient();
  const [openingFloat, setOpeningFloat] = useState('0');
  const [movementType, setMovementType] = useState<'PaidIn' | 'PaidOut'>('PaidOut');
  const [movementAmount, setMovementAmount] = useState('');
  const [movementReason, setMovementReason] = useState('');
  const [actualCash, setActualCash] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const key = ['pos', 'cashier-session', branchId, registerId];
  const base = endpoints.cashierSession(branchId);
  const session = useQuery({
    queryKey: key,
    enabled: Boolean(branchId && registerId),
    queryFn: async () => (await api.get<Session | null>(base + '/registers/' + registerId + '/session')).data ?? null,
    refetchInterval: 30000,
  });
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: key });
    await client.invalidateQueries({ queryKey: ['pos', 'registers', branchId] });
  };
  const open = useMutation({
    mutationFn: async () => (await api.post(base + '/open', {
      openingFloat: Number(openingFloat), currencyCode: 'INR', registerId,
    })).data,
    onSuccess: () => { setError(''); refresh(); },
    onError: e => setError(apiErrorMessage(e)),
  });
  const movement = useMutation({
    mutationFn: async () => (await api.post(base + '/movements', {
      type: movementType, amount: Number(movementAmount), reason: movementReason.trim(), idempotencyKey: crypto.randomUUID(), registerId,
    })).data,
    onSuccess: () => { setMovementAmount(''); setMovementReason(''); setError(''); refresh(); },
    onError: e => setError(apiErrorMessage(e)),
  });
  const close = useMutation({
    mutationFn: async () => (await api.post(base + '/close', {
      actualClosingCash: Number(actualCash), note: note.trim() || null, registerId,
    })).data,
    onSuccess: () => { setError(''); refresh(); },
    onError: e => setError(apiErrorMessage(e)),
  });
  if (!branchId || !registerId) return null;
  if (session.isLoading) return <section className="feature-panel"><p>Loading cashier session…</p></section>;
  if (session.isError) return <section className="feature-panel"><h2>Cashier session</h2><p className="error-text">{apiErrorMessage(session.error)}</p><button className="subtle-action" onClick={() => session.refetch()}>Retry</button></section>;
  const current = session.data;
  return <section className="feature-panel cashier-session-panel">
    <div className="feature-panel-heading"><div><h2>Cashier session · {current?.registerName ?? 'Selected register'}</h2><p>Register float, cash movements and end-of-shift reconciliation.</p></div><span className="status-pill">{current?.isOpen ? 'Register open' : 'Register closed'}</span></div>
    {!current ? <div className="form-grid">
      <label>Opening cash float (INR)<input type="number" min="0" step="0.01" value={openingFloat} onChange={e => setOpeningFloat(e.target.value)} /></label>
      <div className="action-row"><button className="primary-action" disabled={open.isPending || !Number.isFinite(Number(openingFloat)) || Number(openingFloat) < 0} onClick={() => open.mutate()}>{open.isPending ? 'Opening…' : 'Open register'}</button></div>
    </div> : <>
      <div className="order-product-grid cashier-session-metrics">
        <article className="order-product"><small>Opening float</small><h3>{money(current.openingFloat, current.currencyCode)}</h3></article>
        <article className="order-product"><small>Cash sales</small><h3>{money(current.cashSales, current.currencyCode)}</h3></article>
        <article className="order-product"><small>Paid in / paid out</small><h3>{money(current.paidIn, current.currencyCode)} / {money(current.paidOut, current.currencyCode)}</h3></article>
        <article className="order-product"><small>Expected drawer cash</small><h3>{money(current.expectedClosingCash, current.currencyCode)}</h3></article>
      </div>
      {current.isOpen ? <>
        <div className="form-grid">
          <label>Movement<select value={movementType} onChange={e => setMovementType(e.target.value as typeof movementType)}><option value="PaidOut">Cash paid out</option><option value="PaidIn">Cash paid in</option></select></label>
          <label>Amount<input type="number" min="0.01" step="0.01" value={movementAmount} onChange={e => setMovementAmount(e.target.value)} /></label>
          <label>Reason<input value={movementReason} maxLength={240} onChange={e => setMovementReason(e.target.value)} placeholder="Petty cash, change float…" /></label>
        </div>
        <button className="subtle-action" disabled={movement.isPending || Number(movementAmount) <= 0 || !movementReason.trim()} onClick={() => movement.mutate()}>{movement.isPending ? 'Saving…' : 'Record cash movement'}</button>
        <div className="form-grid">
          <label>Counted closing cash (INR)<input type="number" min="0" step="0.01" value={actualCash} onChange={e => setActualCash(e.target.value)} /></label>
          <label>Closing note (optional)<input value={note} maxLength={500} onChange={e => setNote(e.target.value)} /></label>
        </div>
        <button className="primary-action" disabled={close.isPending || actualCash === '' || Number(actualCash) < 0} onClick={() => close.mutate()}>{close.isPending ? 'Closing…' : 'Close register & reconcile'}</button>
      </> : <div className="notice">Session closed · Counted {money(current.actualClosingCash ?? 0, current.currencyCode)} · Variance <b>{money(current.cashVariance ?? 0, current.currencyCode)}</b></div>}
      {current.movements.length > 0 && <div className="table-wrap"><table><thead><tr><th>Time (UTC)</th><th>Movement</th><th>Reason</th><th>Amount</th></tr></thead><tbody>{current.movements.map(item => <tr key={item.id}><td>{new Date(item.occurredAtUtc).toLocaleString()}</td><td>{item.type}</td><td>{item.reason}</td><td>{money(item.amount, current.currencyCode)}</td></tr>)}</tbody></table></div>}
    </>}
    {error && <p className="error-text">{error}</p>}
  </section>;
}
