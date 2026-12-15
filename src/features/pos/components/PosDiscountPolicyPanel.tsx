import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { endpoints } from '../../../lib/endpoints';

type DiscountKind = 'Percentage' | 'FixedAmount';
type DiscountPolicy = {
  id: string;
  name: string;
  kind: DiscountKind;
  value: number;
  minimumOrderSubtotal: number;
  maximumDiscountAmount: number | null;
  approvalRequiredAbove: number;
  requiresReason: boolean;
  isActive: boolean;
  startsAtUtc: string | null;
  endsAtUtc: string | null;
};
type DiscountQuote = {
  orderSubtotal: number;
  discountAmount: number;
  payableAmount: number;
  reason: string | null;
  requiresManagerApproval: boolean;
};

const money = (value: number) => new Intl.NumberFormat(undefined, {
  style: 'currency', currency: 'INR',
}).format(value);

export function PosDiscountPolicyPanel() {
  const branchId = useCurrentBranchId();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<DiscountKind>('Percentage');
  const [value, setValue] = useState('10');
  const [minimum, setMinimum] = useState('0');
  const [maximum, setMaximum] = useState('');
  const [approvalAbove, setApprovalAbove] = useState('100');
  const [requiresReason, setRequiresReason] = useState(false);
  const [subtotal, setSubtotal] = useState('');
  const [reason, setReason] = useState('');
  const [selectedPolicy, setSelectedPolicy] = useState('');
  const [message, setMessage] = useState('');

  const base = endpoints.posDiscountPolicies(branchId);
  const queryKey = ['pos', 'discount-policies', branchId];
  const policies = useQuery({
    queryKey,
    enabled: Boolean(branchId),
    queryFn: async () => (await api.get<DiscountPolicy[]>(base + '/')).data,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const create = useMutation({
    mutationFn: async () => (await api.post<DiscountPolicy>(base + '/', {
      name: name.trim(), kind, value: Number(value),
      minimumOrderSubtotal: Number(minimum),
      maximumDiscountAmount: maximum.trim() ? Number(maximum) : null,
      approvalRequiredAbove: Number(approvalAbove), requiresReason,
      isActive: true, startsAtUtc: null, endsAtUtc: null,
    })).data,
    onSuccess: () => {
      setName('');
      setMessage('Discount policy created for this branch.');
      refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const deactivate = useMutation({
    mutationFn: async (policyId: string) =>
      (await api.post(base + '/' + policyId + '/deactivate')).data,
    onSuccess: () => {
      setMessage('Discount policy deactivated.');
      refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const quote = useMutation({
    mutationFn: async () => (await api.post<DiscountQuote>(base + '/quote', {
      policyId: selectedPolicy,
      orderSubtotal: Number(subtotal),
      reason: reason.trim() || null,
    })).data,
    onSuccess: () => setMessage('Quote calculated from the selected branch policy.'),
    onError: error => setMessage(apiErrorMessage(error)),
  });

  if (!branchId) return null;
  const validPolicy = name.trim().length > 0 &&
    Number(value) > 0 && Number.isFinite(Number(value)) &&
    Number(minimum) >= 0 && Number.isFinite(Number(minimum)) &&
    Number(approvalAbove) >= 0 && Number.isFinite(Number(approvalAbove)) &&
    (!maximum.trim() || (Number(maximum) > 0 && Number.isFinite(Number(maximum))));
  const activePolicies = (policies.data ?? []).filter(policy => policy.isActive);

  return (
    <section className="feature-panel pos-discount-panel">
      <div className="feature-panel-heading">
        <div>
          <h2>POS discount policies</h2>
          <p>Branch-scoped discount rules, approval thresholds and quote validation.</p>
        </div>
        <button className="subtle-action" onClick={refresh} disabled={policies.isFetching}>Refresh</button>
      </div>

      {policies.isLoading ? <p>Loading discount policies…</p> :
        policies.isError ? <p className="error-text">{apiErrorMessage(policies.error)}</p> :
          <div className="table-wrap">
            <table>
              <thead><tr><th>Policy</th><th>Rule</th><th>Minimum</th><th>Approval above</th><th>Status</th><th /></tr></thead>
              <tbody>
                {(policies.data ?? []).map(policy => (
                  <tr key={policy.id}>
                    <td>{policy.name}{policy.requiresReason ? <small> · Reason required</small> : null}</td>
                    <td>{policy.kind === 'Percentage' ? policy.value + '%' : money(policy.value)}</td>
                    <td>{money(policy.minimumOrderSubtotal)}</td>
                    <td>{money(policy.approvalRequiredAbove)}</td>
                    <td>{policy.isActive ? 'Active' : 'Inactive'}</td>
                    <td>{policy.isActive ? <button className="table-action" disabled={deactivate.isPending} onClick={() => deactivate.mutate(policy.id)}>Deactivate</button> : null}</td>
                  </tr>
                ))}
                {(policies.data ?? []).length === 0 && <tr><td colSpan={6}>No discount policies configured for this branch.</td></tr>}
              </tbody>
            </table>
          </div>}

      <div className="form-grid">
        <label>Policy name<input value={name} maxLength={100} onChange={event => setName(event.target.value)} /></label>
        <label>Discount type<select value={kind} onChange={event => setKind(event.target.value as DiscountKind)}><option value="Percentage">Percentage</option><option value="FixedAmount">Fixed amount</option></select></label>
        <label>{kind === 'Percentage' ? 'Percentage value' : 'Fixed amount (INR)'}<input type="number" min="0.01" step="0.01" value={value} onChange={event => setValue(event.target.value)} /></label>
        <label>Minimum order subtotal (INR)<input type="number" min="0" step="0.01" value={minimum} onChange={event => setMinimum(event.target.value)} /></label>
        <label>Maximum discount (optional)<input type="number" min="0.01" step="0.01" value={maximum} onChange={event => setMaximum(event.target.value)} /></label>
        <label>Manager approval above (INR)<input type="number" min="0" step="0.01" value={approvalAbove} onChange={event => setApprovalAbove(event.target.value)} /></label>
        <label className="checkbox-label"><input type="checkbox" checked={requiresReason} onChange={event => setRequiresReason(event.target.checked)} /> Require a reason</label>
      </div>
      <button className="primary-action" disabled={!validPolicy || create.isPending} onClick={() => create.mutate()}>{create.isPending ? 'Creating…' : 'Create branch policy'}</button>

      <div className="feature-panel-heading">
        <div><h3>Discount quote</h3><p>Preview policy calculation. This does not apply a discount to an order.</p></div>
      </div>
      <div className="form-grid">
        <label>Active policy<select value={selectedPolicy} onChange={event => setSelectedPolicy(event.target.value)}><option value="">Select policy</option>{activePolicies.map(policy => <option key={policy.id} value={policy.id}>{policy.name}</option>)}</select></label>
        <label>Order discount base (INR)<input type="number" min="0.01" step="0.01" value={subtotal} onChange={event => setSubtotal(event.target.value)} /></label>
        <label>Reason (optional)<input maxLength={240} value={reason} onChange={event => setReason(event.target.value)} /></label>
      </div>
      <button className="subtle-action" disabled={!selectedPolicy || Number(subtotal) <= 0 || quote.isPending} onClick={() => quote.mutate()}>{quote.isPending ? 'Calculating…' : 'Calculate quote'}</button>
      {quote.data && <div className="notice">
        Discount {money(quote.data.discountAmount)} · Payable {money(quote.data.payableAmount)}
        {quote.data.requiresManagerApproval ? ' · Manager approval required' : ' · Within policy approval limit'}
      </div>}
      {message && <p className="form-message" role="status">{message}</p>}
    </section>
  );
}
