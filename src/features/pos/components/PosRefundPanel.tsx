import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { posOrderService } from '../services/pos-api';
import type { PaymentResponse } from '../../../shared/components/OrderEntryWorkspace';

type Props = { branchId: string | null; payments: PaymentResponse[] };

function PaymentRefundCard({ branchId, payment }: { branchId: string; payment: PaymentResponse }) {
  const client = useQueryClient();
  const [amount, setAmount] = useState(String(payment.amount));
  const [reason, setReason] = useState('');
  const [decisionReason, setDecisionReason] = useState('');
  const [error, setError] = useState('');
  const key = ['pos', 'refunds', branchId, payment.id];
  const refunds = useQuery({
    queryKey: key,
    queryFn: () => posOrderService.listRefunds(branchId, payment.id),
    enabled: payment.status.toLowerCase() === 'captured',
  });
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const request = useMutation({
    mutationFn: () => posOrderService.requestRefund(branchId, payment.id, {
      amount: Number(amount), reason: reason.trim(), idempotencyKey: crypto.randomUUID(),
    }),
    onSuccess: () => { setReason(''); setError(''); refresh(); },
    onError: e => setError(apiErrorMessage(e)),
  });
  const decide = useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: 'approve' | 'reject' }) =>
      posOrderService.decideRefund(branchId, payment.id, id, decision, { reason: decisionReason.trim() || null }),
    onSuccess: () => { setDecisionReason(''); setError(''); refresh(); },
    onError: e => setError(apiErrorMessage(e)),
  });

  if (payment.status.toLowerCase() !== 'captured') return null;
  return <article className="order-product pos-refund-card">
    <div className="feature-panel-heading">
      <div><b>{payment.method} payment</b><p>{payment.currencyCode} {payment.amount.toFixed(2)} · {payment.id.slice(0, 8)}</p></div>
      <span className="status-pill">Captured</span>
    </div>
    <div className="form-grid">
      <label>Refund amount<input type="number" min="0.01" max={payment.amount} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      <label>Reason<input maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for refund" /></label>
    </div>
    <button className="subtle-action" disabled={request.isPending || Number(amount) <= 0 || Number(amount) > payment.amount || !reason.trim()}
      onClick={() => request.mutate()}>{request.isPending ? 'Submitting…' : 'Request refund approval'}</button>
    {refunds.isLoading ? <small>Loading refund history…</small> : refunds.isError ?
      <p className="error-text">{apiErrorMessage(refunds.error)}</p> :
      <div className="table-wrap"><table><thead><tr><th>Amount</th><th>Status</th><th>Reason</th><th>Decision</th></tr></thead>
        <tbody>{(refunds.data ?? []).map(item => <tr key={item.refundRequestId}>
          <td>{item.currencyCode} {item.amount.toFixed(2)}</td><td>{item.status}</td><td>{item.reason}</td>
          <td>{item.status === 'pending' ? <span>Awaiting manager</span> : item.decisionReason || '—'}</td>
        </tr>)}</tbody></table></div>}
    {(refunds.data ?? []).some(x => x.status === 'pending') && <>
      <label>Manager decision note<input maxLength={500} value={decisionReason} onChange={e => setDecisionReason(e.target.value)} placeholder="Optional decision note" /></label>
      <div className="action-row">{(refunds.data ?? []).filter(x => x.status === 'pending').map(item => <span className="action-row" key={item.refundRequestId}>
        <button className="primary-action" disabled={decide.isPending} onClick={() => decide.mutate({ id: item.refundRequestId, decision: 'approve' })}>Approve</button>
        <button className="subtle-action" disabled={decide.isPending} onClick={() => decide.mutate({ id: item.refundRequestId, decision: 'reject' })}>Reject</button>
      </span>)}</div>
    </>}
    <small>Approval is an authorization record only. It does not transfer money or complete the refund.</small>
    {error && <p className="error-text">{error}</p>}
  </article>;
}

export function PosRefundPanel({ branchId, payments }: Props) {
  const captured = payments.filter(x => x.status.toLowerCase() === 'captured');
  if (!branchId || captured.length === 0) return null;
  return <section className="feature-panel">
    <div className="feature-panel-heading"><div><h3>Refund approvals</h3><p>Request a refund against a captured payment and route it to a separate manager for review.</p></div></div>
    <div className="order-product-grid">{captured.map(payment =>
      <PaymentRefundCard key={payment.id} branchId={branchId} payment={payment} />)}</div>
  </section>;
}
