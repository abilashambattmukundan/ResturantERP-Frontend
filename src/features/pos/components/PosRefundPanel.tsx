import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { getApplicationBranches, getIdentityMe } from '../../../lib/identity';
import { posOrderService } from '../services/pos-api';
import type { PaymentResponse } from '../../../shared/components/OrderEntryWorkspace';

type Props = { branchId: string | null; registerId: string | null; payments: PaymentResponse[] };

function PaymentRefundCard({ branchId, registerId, payment, canManageRefunds }: { branchId: string; registerId: string | null; payment: PaymentResponse; canManageRefunds: boolean }) {
  const client = useQueryClient();
  const [amount, setAmount] = useState(String(payment.amount));
  const [reason, setReason] = useState('');
  const [decisionReason, setDecisionReason] = useState('');
  const [settlementKeys, setSettlementKeys] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const key = ['pos', 'refunds', branchId, payment.id];
  const refunds = useQuery({
    queryKey: key,
    queryFn: () => posOrderService.listRefunds(branchId, payment.id),
    enabled: ['captured', 'refundpending', 'refunded'].includes(payment.status.toLowerCase()),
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
  const settle = useMutation({
    mutationFn: ({ id, method, idempotencyKey }: {
      id: string; method: 'cash' | 'provider'; idempotencyKey: string;
    }) => posOrderService.settleRefund(branchId, payment.id, id, method, { idempotencyKey, registerId: registerId ?? undefined }),
    onSuccess: result => {
      setError('');
      if (result.status === 'settled' || result.status === 'settlement_failed') {
        setSettlementKeys(current => { const next = { ...current }; delete next[result.refundRequestId]; return next; });
      } else if (result.settlementIdempotencyKey) {
        setSettlementKeys(current => ({ ...current, [result.refundRequestId]: result.settlementIdempotencyKey! }));
      }
      refresh();
    },
    onError: e => { setError(apiErrorMessage(e)); refresh(); },
  });
  const reconcile = useMutation({
    mutationFn: (refundRequestId: string) =>
      posOrderService.reconcileRefund(branchId, payment.id, refundRequestId),
    onSuccess: result => {
      setError('');
      if (result.status === 'settled' || result.status === 'settlement_failed') {
        setSettlementKeys(current => { const next = { ...current }; delete next[result.refundRequestId]; return next; });
      }
      refresh();
    },
    onError: e => { setError(apiErrorMessage(e)); refresh(); },
  });

  const settleRefund = (refundRequestId: string, method: 'cash' | 'provider', existingKey?: string | null) => {
    const idempotencyKey = existingKey || settlementKeys[refundRequestId] || crypto.randomUUID();
    setSettlementKeys(current => ({ ...current, [refundRequestId]: idempotencyKey }));
    setError('');
    settle.mutate({ id: refundRequestId, method, idempotencyKey });
  };

  if (!['captured', 'refundpending', 'refunded'].includes(payment.status.toLowerCase())) return null;
  const canRequestRefund = payment.status.toLowerCase() === 'captured';
  const isCash = payment.method.toLowerCase() === 'cash';
  return <article className="order-product pos-refund-card">
    <div className="feature-panel-heading">
      <div><b>{payment.method} payment</b><p>{payment.currencyCode} {payment.amount.toFixed(2)} · {payment.id.slice(0, 8)}</p></div>
      <span className="status-pill">{payment.status}</span>
    </div>
    {canRequestRefund && <>
      <div className="form-grid">
        <label>Refund amount<input type="number" min="0.01" max={payment.amount} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label>Reason<input maxLength={500} value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason for refund" /></label>
      </div>
      <button className="subtle-action" disabled={request.isPending || Number(amount) <= 0 || Number(amount) > payment.amount || !reason.trim()}
        onClick={() => request.mutate()}>{request.isPending ? 'Submitting…' : 'Request refund approval'}</button>
    </>}
    {refunds.isLoading ? <small>Loading refund history…</small> : refunds.isError ?
      <p className="error-text">{apiErrorMessage(refunds.error)}</p> :
      <div className="table-wrap"><table><thead><tr><th>Amount</th><th>Status</th><th>Reason</th><th>Decision / Provider</th></tr></thead>
        <tbody>{(refunds.data ?? []).map(item => <tr key={item.refundRequestId}>
          <td>{item.currencyCode} {item.amount.toFixed(2)}</td><td>{item.status.replaceAll('_', ' ')}</td><td>{item.reason}</td>
          <td>{item.providerRefundId || item.decisionReason || '—'}</td>
        </tr>)}</tbody></table></div>}
    {canManageRefunds && (refunds.data ?? []).some(x => x.status === 'pending') && <>
      <label>Manager decision note<input maxLength={500} value={decisionReason} onChange={e => setDecisionReason(e.target.value)} placeholder="Optional decision note" /></label>
      <div className="action-row">{(refunds.data ?? []).filter(x => x.status === 'pending').map(item => <span className="action-row" key={item.refundRequestId}>
        <button className="primary-action" disabled={decide.isPending} onClick={() => decide.mutate({ id: item.refundRequestId, decision: 'approve' })}>Approve</button>
        <button className="subtle-action" disabled={decide.isPending} onClick={() => decide.mutate({ id: item.refundRequestId, decision: 'reject' })}>Reject</button>
      </span>)}</div>
    </>}
    {canManageRefunds && (refunds.data ?? []).filter(x =>
      x.status === 'approved' || x.status === 'settlement_pending' || x.status === 'processing'
    ).map(item => {
      const idempotencyKey = item.settlementIdempotencyKey || settlementKeys[item.refundRequestId];
      const isRetry = item.status === 'settlement_pending';
      const isReconcile = !isCash && item.status === 'processing' && Boolean(item.providerRefundId);
      return <div className="action-row" key={item.refundRequestId}>
        <button className="primary-action" disabled={settle.isPending || reconcile.isPending}
          onClick={() => {
            if (isReconcile) {
              reconcile.mutate(item.refundRequestId);
              return;
            }
            settleRefund(item.refundRequestId, isCash ? 'cash' : 'provider', idempotencyKey);
          }}>
          {settle.isPending || reconcile.isPending ? 'Processing…' : isCash ? 'Pay cash refund'
            : isReconcile ? 'Reconcile provider status'
            : isRetry ? 'Retry provider request' : 'Initiate provider refund'}
        </button>
        {(isRetry || isReconcile) && <small>Retries retain the original provider idempotency key. Reconciliation checks the provider refund reference.</small>}
      </div>;
    })}
    <small>{isCash
      ? 'Cash payout requires an open register session and sufficient drawer balance. Manager approval is required.'
      : 'Card and UPI refunds are processed through the configured payment provider. Processing is not confirmation that funds have reached the customer.'}</small>
    {error && <p className="error-text">{error}</p>}
  </article>;
}

export function PosRefundPanel({ branchId, registerId, payments }: Props) {
  const identity = useQuery({ queryKey: ['identity', 'me'], queryFn: getIdentityMe });
  const posBranches = useQuery({
    queryKey: ['identity', 'application-branches', 'pos'],
    queryFn: () => getApplicationBranches('pos'),
  });
  const captured = payments.filter(x => ['captured', 'refundpending', 'refunded'].includes(x.status.toLowerCase()));
  if (!branchId || captured.length === 0) return null;
  const canManageRefunds = Boolean(identity.data?.isOrganizationAdmin ||
    posBranches.data?.some(item => item.id === branchId && item.role?.toLowerCase() === 'branchmanager'));
  return <section className="feature-panel">
    <div className="feature-panel-heading"><div><h3>Refund approvals & settlement</h3><p>Cashiers can request refunds. Branch managers approve and execute settlements using branch-specific permissions.</p></div></div>
    <div className="order-product-grid">{captured.map(payment =>
      <PaymentRefundCard key={payment.id} branchId={branchId} registerId={registerId} payment={payment} canManageRefunds={canManageRefunds} />)}</div>
  </section>;
}
