import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { paymentSettlementService } from '../services/operations-api';
import { apiErrorMessage } from '../../../lib/api';

type Settlement = { id: string; provider: string; providerSettlementId: string; settlementDate: string; currencyCode: string; bankReference?: string; grossAmount: number; feeAmount: number; netAmount: number; paymentCount: number; accountingStatus: string; reserveAmount?: number; withheldAmount?: number; adjustmentAmount?: number };
type ReserveRelease = { id: string; provider: string; currencyCode: string; amount: number; accountingStatus: string; releaseDate: string; providerReleaseId: string; bankReference?: string };\ntype PaymentDebit = { id: string; providerEventId: string; gatewayPaymentId: string; debitType: string; eventDate: string; currencyCode: string; amount: number; accountingStatus: string; bankReference?: string };\ntype FxConversion = { id: string; providerEventId: string; gatewayPaymentId: string; eventDate: string; sourceCurrencyCode: string; sourceAmount: number; baseCurrencyCode: string; netBankAmount: number; fxRate: number; realizedFxDifference: number; accountingStatus: string };\ntype PayoutOffset = { id: string; providerEventId: string; gatewayPaymentId: string; providerSettlementId: string; eventDate: string; currencyCode: string; amount: number; accountingStatus: string; debitType: string };

export function PaymentSettlementsPage() {
  const qc = useQueryClient();
  const branchId = useCurrentBranchId();
  const [from, setFrom] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10));
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState('');
  const [form, setForm] = useState({ providerSettlementId: '', settlementDate: new Date().toISOString().slice(0, 10), currencyCode: 'INR', bankReference: '', reserveAmount: '0', withheldAmount: '0', adjustmentAmount: '0' });
  const [linesJson, setLinesJson] = useState('[\n  { "gatewayPaymentId": "", "grossAmount": 0, "feeAmount": 0 }\n]');

  const settlements = useQuery({
    queryKey: ['operations', 'payment-settlements', branchId, from, to],
    queryFn: () => paymentSettlementService.settlements(branchId, from, to),
    enabled: Boolean(branchId && from <= to),
  });
  const debits = useQuery({ queryKey: ['operations', 'payment-debits', branchId, from, to], queryFn: () => paymentSettlementService.paymentDebits(branchId, from, to), enabled: Boolean(branchId && from <= to) });\n  const conversions = useQuery({ queryKey: ['operations', 'fx-conversions', branchId, from, to], queryFn: () => paymentSettlementService.fxConversions(branchId, from, to), enabled: Boolean(branchId && from <= to) });\n  const offsets = useQuery({ queryKey: ['operations', 'payout-offsets', branchId, from, to], queryFn: () => paymentSettlementService.payoutOffsets(branchId, from, to), enabled: Boolean(branchId && from <= to) });\n  const reserves = useQuery({
    queryKey: ['operations', 'reserve-releases', branchId, from, to],
    queryFn: () => paymentSettlementService.reserveReleases(branchId, from, to),
    enabled: Boolean(branchId && from <= to),
  });
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['operations', 'payment-settlements', branchId] }),
      qc.invalidateQueries({ queryKey: ['operations', 'reserve-releases', branchId] }),\n      qc.invalidateQueries({ queryKey: ['operations', 'payment-debits', branchId] }),\n      qc.invalidateQueries({ queryKey: ['operations', 'fx-conversions', branchId] }),\n      qc.invalidateQueries({ queryKey: ['operations', 'payout-offsets', branchId] }),
    ]);
  };
  const importSettlement = useMutation({
    mutationFn: () => {
      const lines = JSON.parse(linesJson) as Array<{ gatewayPaymentId: string; grossAmount: number; feeAmount: number }>;
      if (!Array.isArray(lines) || lines.length === 0 || lines.some(line => !line.gatewayPaymentId?.trim() || line.grossAmount <= 0 || line.feeAmount < 0)) {
        throw new Error('Provide at least one valid gateway payment line with a payment ID, positive gross amount and non-negative fee.');
      }
      return paymentSettlementService.importRazorpay(branchId, {
        idempotencyKey: crypto.randomUUID(),
        providerSettlementId: form.providerSettlementId,
        settlementDate: form.settlementDate,
        currencyCode: form.currencyCode.toUpperCase(),
        bankReference: form.bankReference || null,
        reserveAmount: Number(form.reserveAmount),
        withheldAmount: Number(form.withheldAmount),
        adjustmentAmount: Number(form.adjustmentAmount),
        lines,
      });
    },
    onSuccess: async () => { setError(''); setForm(v => ({ ...v, providerSettlementId: '', bankReference: '' })); await refresh(); },
    onError: reason => setError(apiErrorMessage(reason)),
  });

  const settlementRows = (settlements.data ?? []) as Settlement[];
  const reserveRows = (reserves.data ?? []) as ReserveRelease[];\n  const debitRows = (debits.data ?? []) as PaymentDebit[];\n  const conversionRows = (conversions.data ?? []) as FxConversion[];\n  const offsetRows = (offsets.data ?? []) as PayoutOffset[];
  if (!branchId) return <div className="feature-page"><h1>Payment settlements</h1><div className="notice">Select an Operations-enabled branch first.</div></div>;

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>GATEWAY FINANCE</div><h1>Payment settlements</h1><p>Reconcile Razorpay settlement batches, fees, reserves and accounting posting status.</p></div><button className="subtle-action" onClick={refresh}>Refresh</button></div>
    {error && <p className="error-text" role="alert">{error}</p>}
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Import Razorpay settlement batch</h2><p>Direct structured import. Provider-signed CSV and reserve/debit/FX evidence imports must be submitted through the secured server integration; signing secrets never belong in the browser.</p></div></div>
      <div className="form-grid"><label>Provider settlement ID<input value={form.providerSettlementId} onChange={e=>setForm(v=>({...v,providerSettlementId:e.target.value}))}/></label><label>Settlement date<input type="date" value={form.settlementDate} onChange={e=>setForm(v=>({...v,settlementDate:e.target.value}))}/></label><label>Currency<input maxLength={3} value={form.currencyCode} onChange={e=>setForm(v=>({...v,currencyCode:e.target.value.toUpperCase()}))}/></label><label>Bank reference<input value={form.bankReference} onChange={e=>setForm(v=>({...v,bankReference:e.target.value}))}/></label><label>Reserve amount<input type="number" min="0" step="0.01" value={form.reserveAmount} onChange={e=>setForm(v=>({...v,reserveAmount:e.target.value}))}/></label><label>Withheld amount<input type="number" min="0" step="0.01" value={form.withheldAmount} onChange={e=>setForm(v=>({...v,withheldAmount:e.target.value}))}/></label><label>Adjustment amount<input type="number" step="0.01" value={form.adjustmentAmount} onChange={e=>setForm(v=>({...v,adjustmentAmount:e.target.value}))}/></label><label className="span-two">Settlement payment lines (JSON)<textarea rows={5} value={linesJson} onChange={e=>setLinesJson(e.target.value)}/></label></div>
      <button className="primary-action" disabled={importSettlement.isPending||!form.providerSettlementId.trim()||!form.settlementDate} onClick={()=>importSettlement.mutate()}>{importSettlement.isPending?'Importing…':'Import settlement batch'}</button>
    </section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Settlement register</h2><p>{settlementRows.length} batches in the selected period.</p></div></div><div className="form-grid"><label>From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
      {settlements.isLoading?<div className="empty-state">Loading settlement batches…</div>:settlements.isError?<div className="error-state">{apiErrorMessage(settlements.error)}</div>:settlementRows.length===0?<div className="empty-state">No payment settlement batches found.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Provider batch</th><th>Date</th><th>Gross</th><th>Fees</th><th>Net</th><th>Payments</th><th>Reserve</th><th>Accounting</th></tr></thead><tbody>{settlementRows.map(item=><tr key={item.id}><td><b>{item.providerSettlementId}</b><small className="table-sub">{item.bankReference||item.provider}</small></td><td>{item.settlementDate}</td><td>{item.currencyCode} {item.grossAmount.toFixed(2)}</td><td>{item.feeAmount.toFixed(2)}</td><td>{item.netAmount.toFixed(2)}</td><td>{item.paymentCount}</td><td>{(item.reserveAmount??0).toFixed(2)}</td><td>{item.accountingStatus}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Provider payment debits</h2><p>Refund, chargeback and other provider-side debit events with accounting status.</p></div></div>{debits.isLoading?<div className="empty-state">Loading payment debits…</div>:debits.isError?<div className="error-state">{apiErrorMessage(debits.error)}</div>:debitRows.length===0?<div className="empty-state">No provider payment debit events found.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Provider event</th><th>Gateway payment</th><th>Type</th><th>Date</th><th>Amount</th><th>Accounting</th></tr></thead><tbody>{debitRows.map(item=><tr key={item.id}><td>{item.providerEventId}</td><td>{item.gatewayPaymentId}</td><td>{item.debitType}</td><td>{item.eventDate}</td><td>{item.currencyCode} {item.amount.toFixed(2)}</td><td>{item.accountingStatus}</td></tr>)}</tbody></table></div>}</section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Foreign exchange conversions</h2><p>Cross-currency gateway conversions and realized FX differences.</p></div></div>{conversions.isLoading?<div className="empty-state">Loading FX conversions…</div>:conversions.isError?<div className="error-state">{apiErrorMessage(conversions.error)}</div>:conversionRows.length===0?<div className="empty-state">No FX conversion records found.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Provider event</th><th>Payment</th><th>Source</th><th>Base net</th><th>FX rate</th><th>Realized difference</th><th>Accounting</th></tr></thead><tbody>{conversionRows.map(item=><tr key={item.id}><td>{item.providerEventId}</td><td>{item.gatewayPaymentId}</td><td>{item.sourceCurrencyCode} {item.sourceAmount.toFixed(2)}</td><td>{item.baseCurrencyCode} {item.netBankAmount.toFixed(2)}</td><td>{item.fxRate}</td><td>{item.realizedFxDifference.toFixed(2)}</td><td>{item.accountingStatus}</td></tr>)}</tbody></table></div>}</section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Settlement payout offsets</h2><p>Provider payout deductions linked to settlement batches and payment transactions.</p></div></div>{offsets.isLoading?<div className="empty-state">Loading payout offsets…</div>:offsets.isError?<div className="error-state">{apiErrorMessage(offsets.error)}</div>:offsetRows.length===0?<div className="empty-state">No payout offset records found.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Provider event</th><th>Settlement</th><th>Payment</th><th>Type</th><th>Date</th><th>Amount</th><th>Accounting</th></tr></thead><tbody>{offsetRows.map(item=><tr key={item.id}><td>{item.providerEventId}</td><td>{item.providerSettlementId}</td><td>{item.gatewayPaymentId}</td><td>{item.debitType}</td><td>{item.eventDate}</td><td>{item.currencyCode} {item.amount.toFixed(2)}</td><td>{item.accountingStatus}</td></tr>)}</tbody></table></div>}</section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Provider reserve releases</h2><p>Reserve release evidence is read from the backend ledger.</p></div></div>{reserves.isLoading?<div className="empty-state">Loading reserve releases…</div>:reserves.isError?<div className="error-state">{apiErrorMessage(reserves.error)}</div>:reserveRows.length===0?<div className="empty-state">No reserve release records found.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Reference</th><th>Provider</th><th>Amount</th><th>Status</th><th>Released</th></tr></thead><tbody>{reserveRows.map(item=><tr key={item.id}><td>{item.providerReleaseId||item.id}</td><td>{item.provider}</td><td>{item.currencyCode} {item.amount.toFixed(2)}</td><td>{item.accountingStatus}</td><td>{item.releaseDate}</td></tr>)}</tbody></table></div>}</section>
  </div>;
}
