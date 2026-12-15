import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiErrorMessage } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';
import { useCurrentBranchId } from '../../../lib/use-branch';

type Policy = { id: string; name: string; isActive: boolean };
type PendingApproval = {
  orderId: string;
  orderNumber: string;
  customerName: string | null;
  policyName: string | null;
  discountAmount: number;
  reason: string | null;
  requestedBy: string | null;
  createdAtUtc: string;
};
type Decision = {
  orderId: string;
  approvalStatus: string;
  discountAmount: number;
  grandTotal: number;
};

const money = (value: number) => new Intl.NumberFormat(undefined, {
  style: 'currency', currency: 'INR',
}).format(value);

export function PosOrderDiscountPanel() {
  const branchId = useCurrentBranchId();
  const client = useQueryClient();
  const [orderId, setOrderId] = useState('');
  const [policyId, setPolicyId] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const policiesKey = ['pos', 'discount-policies', branchId];
  const approvalsKey = ['pos', 'discount-approvals', branchId];
  const policyBase = endpoints.posDiscountPolicies(branchId);
  const orderBase = endpoints.posDiscountOrders(branchId);

  const policies = useQuery({
    queryKey: policiesKey,
    enabled: Boolean(branchId),
    queryFn: async () => (await api.get<Policy[]>(policyBase + '/')).data,
  });
  const approvals = useQuery({
    queryKey: approvalsKey,
    enabled: Boolean(branchId),
    queryFn: async () => (await api.get<PendingApproval[]>(orderBase + '/discount-approvals')).data,
    refetchInterval: 30000,
  });
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: approvalsKey }),
      client.invalidateQueries({ queryKey: ['orders', branchId] }),
    ]);
  };
  const apply = useMutation({
    mutationFn: async () => (await api.post<Decision>(
      orderBase + '/' + orderId.trim() + '/discount',
      { policyId, reason: reason.trim() || null },
    )).data,
    onSuccess: async result => {
      setMessage('Discount applied. Approval status: ' + result.approvalStatus + '. New total: ' + money(result.grandTotal));
      setReason('');
      await refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const decide = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'approve' | 'reject' }) =>
      (await api.post<Decision>(orderBase + '/' + id + '/discount/' + action)).data,
    onSuccess: async result => {
      setMessage('Order ' + result.orderId + ' discount ' + result.approvalStatus.toLowerCase() + '.');
      await refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  if (!branchId) return null;
  const activePolicies = (policies.data ?? []).filter(policy => policy.isActive);
  const validOrderId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId.trim());

  return (
    <section className="feature-panel pos-order-discount-panel">
      <div className="feature-panel-heading">
        <div><h2>Order discounts & approvals</h2><p>Apply a policy before payment or kitchen confirmation. Manager approval is required when the policy threshold is exceeded.</p></div>
        <button className="subtle-action" onClick={refresh} disabled={approvals.isFetching}>Refresh</button>
      </div>
      <div className="form-grid">
        <label>Order ID<input value={orderId} onChange={event => setOrderId(event.target.value)} placeholder="Paste the order UUID" /></label>
        <label>Discount policy<select value={policyId} onChange={event => setPolicyId(event.target.value)}><option value="">Select policy</option>{activePolicies.map(policy => <option key={policy.id} value={policy.id}>{policy.name}</option>)}</select></label>
        <label>Reason (optional)<input value={reason} maxLength={240} onChange={event => setReason(event.target.value)} placeholder="Reason required by policy, if configured" /></label>
      </div>
      <button className="primary-action" disabled={!validOrderId || !policyId || apply.isPending} onClick={() => apply.mutate()}>{apply.isPending ? 'Applying…' : 'Apply discount to order'}</button>

      <div className="feature-panel-heading">
        <div><h3>Pending manager approvals</h3><p>Only pending discounts in the selected branch are shown.</p></div>
      </div>
      {approvals.isLoading ? <p>Loading approval queue…</p> :
        approvals.isError ? <p className="error-text">{apiErrorMessage(approvals.error)}</p> :
          <div className="table-wrap">
            <table>
              <thead><tr><th>Order</th><th>Policy</th><th>Discount</th><th>Reason</th><th>Requested</th><th>Decision</th></tr></thead>
              <tbody>
                {(approvals.data ?? []).map(item => (
                  <tr key={item.orderId}>
                    <td><b>{item.orderNumber}</b><small>{item.customerName || item.orderId}</small></td>
                    <td>{item.policyName || 'Discount policy'}</td>
                    <td>{money(item.discountAmount)}</td>
                    <td>{item.reason || '—'}</td>
                    <td>{new Date(item.createdAtUtc).toLocaleString()}</td>
                    <td><div className="action-row"><button className="table-action" disabled={decide.isPending} onClick={() => decide.mutate({ id: item.orderId, action: 'approve' })}>Approve</button><button className="table-action" disabled={decide.isPending} onClick={() => decide.mutate({ id: item.orderId, action: 'reject' })}>Reject</button></div></td>
                  </tr>
                ))}
                {(approvals.data ?? []).length === 0 && <tr><td colSpan={6}>No discounts are waiting for approval in this branch.</td></tr>}
              </tbody>
            </table>
          </div>}
      {message && <p className="form-message" role="status">{message}</p>}
    </section>
  );
}
