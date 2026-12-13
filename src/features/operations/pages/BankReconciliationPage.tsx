import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { accountingService, bankReconciliationService } from '../services/operations-api';
import { apiErrorMessage } from '../../../lib/api';

type LedgerAccount = { id: string; code: string; name: string; type: string };
type StatementLine = { id: string; providerTransactionId: string; transactionDate: string; direction: string; amount: number; reference?: string; description?: string; isMatched: boolean };
type Statement = { id: string; statementId: string; bankAccountName: string; currencyCode: string; periodStartsOn: string; periodEndsOn: string; lineCount: number; matchedCreditCount: number; unmatchedCreditCount: number; closingBalance: number; lines: StatementLine[] };
type Settlement = { id: string; providerSettlementId: string; settlementDate: string; currencyCode: string; netAmount: number; bankReference?: string };
type Match = { id: string; bankTransactionId: string; bankTransactionDate: string; bankCreditAmount: number; currencyCode: string; providerSettlementId: string; settlementNetAmount: number; bankReference: string };
type AgeingItem = { sourceId: string; sourceType: string; sourceDate: string; daysOutstanding: number; ageBucket: string; currencyCode: string; amount: number; reference: string };
type ReconciliationPeriod = { id: string; name: string; startsOn: string; endsOn: string; status: string; unmatchedBankCreditCountAtLock: number; unmatchedBankDebitCountAtLock: number; unmatchedProviderSettlementCountAtLock: number };
type Escalation = { id: string; sourceType: string; escalationLevel: string; daysOutstanding: number; currencyCode: string; amount: number; reference: string };

const today = new Date().toISOString().slice(0, 10);

export function BankReconciliationPage() {
  const qc = useQueryClient();
  const branchId = useCurrentBranchId();
  const [from, setFrom] = useState(new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10));
  const [to, setTo] = useState(today);
  const [error, setError] = useState('');
  const [statement, setStatement] = useState({ bankLedgerAccountId: '', statementId: '', currencyCode: 'INR', periodStartsOn: from, periodEndsOn: to, openingBalance: '', closingBalance: '' });
  const [line, setLine] = useState({ providerTransactionId: '', transactionDate: today, direction: 'Credit', amount: '', reference: '', description: '' });
  const [lines, setLines] = useState<Array<{ providerTransactionId: string; transactionDate: string; direction: string; amount: number; reference: string | null; description: string | null }>>([]);
  const [matchSelection, setMatchSelection] = useState({ bankStatementLineId: '', paymentSettlementBatchId: '' });
  const [periodForm, setPeriodForm] = useState({ name: '', bankLedgerAccountId: '', startsOn: from, endsOn: to });

  const accounts = useQuery({ queryKey: ['operations', 'ledger-accounts', branchId], queryFn: () => accountingService.accounts(branchId), enabled: Boolean(branchId) });
  const statements = useQuery({ queryKey: ['operations', 'bank-statements', branchId, from, to], queryFn: () => bankReconciliationService.statements(branchId, from, to), enabled: Boolean(branchId) });
  const unmatched = useQuery({ queryKey: ['operations', 'bank-unmatched', branchId, from, to], queryFn: () => bankReconciliationService.unmatched(branchId, from, to), enabled: Boolean(branchId) });
  const matches = useQuery({ queryKey: ['operations', 'bank-matches', branchId, from, to], queryFn: () => bankReconciliationService.matches(branchId, from, to), enabled: Boolean(branchId) });
  const ageing = useQuery({ queryKey: ['operations', 'bank-ageing', branchId, to], queryFn: () => bankReconciliationService.ageing(branchId, to), enabled: Boolean(branchId) });
  const escalations = useQuery({ queryKey: ['operations', 'bank-escalations', branchId, from, to], queryFn: () => bankReconciliationService.escalations(branchId, from, to), enabled: Boolean(branchId) });
  const periods = useQuery({ queryKey: ['operations', 'bank-periods', branchId], queryFn: () => bankReconciliationService.periods(branchId), enabled: Boolean(branchId) });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['operations', 'bank-statements', branchId] }),
      qc.invalidateQueries({ queryKey: ['operations', 'bank-unmatched', branchId] }),
      qc.invalidateQueries({ queryKey: ['operations', 'bank-matches', branchId] }),
      qc.invalidateQueries({ queryKey: ['operations', 'bank-ageing', branchId] }),
      qc.invalidateQueries({ queryKey: ['operations', 'bank-escalations', branchId] }),
      qc.invalidateQueries({ queryKey: ['operations', 'bank-periods', branchId] }),
    ]);
  };
  const importStatement = useMutation({
    mutationFn: () => bankReconciliationService.importStatement(branchId, {
      idempotencyKey: crypto.randomUUID(), bankLedgerAccountId: statement.bankLedgerAccountId,
      statementId: statement.statementId, currencyCode: statement.currencyCode.toUpperCase(),
      periodStartsOn: statement.periodStartsOn, periodEndsOn: statement.periodEndsOn,
      openingBalance: Number(statement.openingBalance), closingBalance: Number(statement.closingBalance), lines,
    }),
    onSuccess: async () => { setLines([]); setStatement(v => ({ ...v, statementId: '', openingBalance: '', closingBalance: '' })); setError(''); await refresh(); },
    onError: reason => setError(apiErrorMessage(reason)),
  });
  const match = useMutation({
    mutationFn: () => bankReconciliationService.matchSettlement(branchId, { idempotencyKey: crypto.randomUUID(), ...matchSelection }),
    onSuccess: async () => { setMatchSelection({ bankStatementLineId: '', paymentSettlementBatchId: '' }); setError(''); await refresh(); },
    onError: reason => setError(apiErrorMessage(reason)),
  });
  const preparePeriod = useMutation({ mutationFn: () => bankReconciliationService.preparePeriod(branchId, { ...periodForm }), onSuccess: async () => { setPeriodForm(v => ({ ...v, name: '' })); await refresh(); }, onError: reason => setError(apiErrorMessage(reason)) });
  const lockPeriod = useMutation({ mutationFn: (id: string) => bankReconciliationService.lockPeriod(branchId, id), onSuccess: refresh, onError: reason => setError(apiErrorMessage(reason)) });
  const unmatch = useMutation({
    mutationFn: (id: string) => bankReconciliationService.unmatch(branchId, id, { idempotencyKey: crypto.randomUUID(), reason: 'Unmatched by authorized finance user' }),
    onSuccess: refresh,
    onError: reason => setError(apiErrorMessage(reason)),
  });

  const accountRows = (accounts.data ?? []) as LedgerAccount[];
  const statementRows = (statements.data ?? []) as Statement[];
  const unmatchedData = unmatched.data as { bankCredits?: StatementLine[]; providerSettlements?: Settlement[] } | undefined;
  const creditRows = unmatchedData?.bankCredits ?? [];
  const settlementRows = unmatchedData?.providerSettlements ?? [];
  const matchRows = (matches.data ?? []) as Match[];
  const ageingRows = ((ageing.data as { items?: AgeingItem[] } | undefined)?.items ?? []) as AgeingItem[];
  const escalationRows = (escalations.data ?? []) as Escalation[];
  const periodRows = (periods.data ?? []) as ReconciliationPeriod[];

  if (!branchId) return <div className="feature-page"><h1>Bank reconciliation</h1><div className="notice">Select an Operations-enabled branch first.</div></div>;

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>FINANCE CONTROL</div><h1>Bank reconciliation</h1><p>Import bank statements, match provider settlements and retain auditable reconciliation records.</p></div><button className="subtle-action" onClick={refresh}>Refresh</button></div>
    {error && <p className="error-text" role="alert">{error}</p>}
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Import bank statement</h2><p>Manual statement import records source lines; provider-signed CSV ingestion is handled by the secured integration route.</p></div></div>
      <div className="form-grid">
        <label className="span-two">Bank ledger account<select value={statement.bankLedgerAccountId} onChange={e=>setStatement(v=>({...v,bankLedgerAccountId:e.target.value}))}><option value="">Select bank ledger account</option>{accountRows.filter(a=>a.name.toLowerCase().includes('bank')||a.code.toLowerCase().includes('bank')).map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
        <label>Statement ID<input value={statement.statementId} onChange={e=>setStatement(v=>({...v,statementId:e.target.value}))}/></label>
        <label>Currency<input maxLength={3} value={statement.currencyCode} onChange={e=>setStatement(v=>({...v,currencyCode:e.target.value.toUpperCase()}))}/></label>
        <label>Period starts<input type="date" value={statement.periodStartsOn} onChange={e=>setStatement(v=>({...v,periodStartsOn:e.target.value}))}/></label>
        <label>Period ends<input type="date" value={statement.periodEndsOn} onChange={e=>setStatement(v=>({...v,periodEndsOn:e.target.value}))}/></label>
        <label>Opening balance<input type="number" step="0.01" value={statement.openingBalance} onChange={e=>setStatement(v=>({...v,openingBalance:e.target.value}))}/></label>
        <label>Closing balance<input type="number" step="0.01" value={statement.closingBalance} onChange={e=>setStatement(v=>({...v,closingBalance:e.target.value}))}/></label>
      </div>
      <div className="form-grid"><label>Bank transaction ID<input value={line.providerTransactionId} onChange={e=>setLine(v=>({...v,providerTransactionId:e.target.value}))}/></label><label>Transaction date<input type="date" value={line.transactionDate} onChange={e=>setLine(v=>({...v,transactionDate:e.target.value}))}/></label><label>Direction<select value={line.direction} onChange={e=>setLine(v=>({...v,direction:e.target.value}))}><option value="Credit">Credit</option><option value="Debit">Debit</option></select></label><label>Amount<input type="number" min="0.01" step="0.01" value={line.amount} onChange={e=>setLine(v=>({...v,amount:e.target.value}))}/></label><label>Reference<input value={line.reference} onChange={e=>setLine(v=>({...v,reference:e.target.value}))}/></label><label>Description<input value={line.description} onChange={e=>setLine(v=>({...v,description:e.target.value}))}/></label></div>
      <div className="action-row"><button className="subtle-action" disabled={!line.providerTransactionId||!line.amount||Number(line.amount)<=0} onClick={()=>{setLines(v=>[...v,{providerTransactionId:line.providerTransactionId,transactionDate:line.transactionDate,direction:line.direction,amount:Number(line.amount),reference:line.reference||null,description:line.description||null}]);setLine(v=>({...v,providerTransactionId:'',amount:'',reference:'',description:''}));}}>Add statement line ({lines.length})</button><button className="primary-action" disabled={importStatement.isPending||!statement.bankLedgerAccountId||!statement.statementId||!lines.length||!statement.openingBalance||!statement.closingBalance||statement.periodStartsOn>statement.periodEndsOn} onClick={()=>importStatement.mutate()}>Import statement</button></div>
    </section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Unmatched bank credits & settlements</h2><p>Select a bank credit and a provider settlement to create a reconciliation match.</p></div></div><div className="form-grid"><label className="span-two">Bank credit<select value={matchSelection.bankStatementLineId} onChange={e=>setMatchSelection(v=>({...v,bankStatementLineId:e.target.value}))}><option value="">Select unmatched bank credit</option>{creditRows.map(x=><option key={x.id} value={x.id}>{x.transactionDate} · {x.providerTransactionId} · {x.amount.toFixed(2)} · {x.reference||''}</option>)}</select></label><label className="span-two">Provider settlement<select value={matchSelection.paymentSettlementBatchId} onChange={e=>setMatchSelection(v=>({...v,paymentSettlementBatchId:e.target.value}))}><option value="">Select unmatched settlement</option>{settlementRows.map(x=><option key={x.id} value={x.id}>{x.providerSettlementId} · {x.settlementDate} · {x.currencyCode} {x.netAmount.toFixed(2)}</option>)}</select></label></div><button className="primary-action" disabled={match.isPending||!matchSelection.bankStatementLineId||!matchSelection.paymentSettlementBatchId} onClick={()=>match.mutate()}>Match settlement</button>{unmatched.isError&&<div className="error-state">{apiErrorMessage(unmatched.error)}</div>}</section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Imported bank statements</h2><p>{statementRows.length} statements in the selected date range.</p></div><div className="form-grid"><label>From<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div></div>{statements.isLoading?<div className="empty-state">Loading bank statements…</div>:statements.isError?<div className="error-state">{apiErrorMessage(statements.error)}</div>:statementRows.length===0?<div className="empty-state">No bank statements imported for this period.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Statement</th><th>Bank account</th><th>Period</th><th>Lines</th><th>Matched credits</th><th>Unmatched credits</th><th>Closing balance</th></tr></thead><tbody>{statementRows.map(x=><tr key={x.id}><td>{x.statementId}</td><td>{x.bankAccountName}</td><td>{x.periodStartsOn} – {x.periodEndsOn}</td><td>{x.lineCount}</td><td>{x.matchedCreditCount}</td><td>{x.unmatchedCreditCount}</td><td>{x.currencyCode} {x.closingBalance.toFixed(2)}</td></tr>)}</tbody></table></div>}</section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Reconciliation period control</h2><p>Prepare a branch/bank-account period and lock it after all expected matching is complete.</p></div></div><div className="form-grid"><label>Period name<input value={periodForm.name} onChange={e=>setPeriodForm(v=>({...v,name:e.target.value}))}/></label><label>Bank ledger account<select value={periodForm.bankLedgerAccountId} onChange={e=>setPeriodForm(v=>({...v,bankLedgerAccountId:e.target.value}))}><option value="">Select bank account</option>{accountRows.filter(a=>a.name.toLowerCase().includes('bank')||a.code.toLowerCase().includes('bank')).map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label><label>Starts on<input type="date" value={periodForm.startsOn} onChange={e=>setPeriodForm(v=>({...v,startsOn:e.target.value}))}/></label><label>Ends on<input type="date" value={periodForm.endsOn} onChange={e=>setPeriodForm(v=>({...v,endsOn:e.target.value}))}/></label></div><button className="primary-action" disabled={preparePeriod.isPending||!periodForm.name.trim()||!periodForm.bankLedgerAccountId||periodForm.startsOn>periodForm.endsOn} onClick={()=>preparePeriod.mutate()}>Prepare reconciliation period</button>{periods.isLoading?<div className="empty-state">Loading reconciliation periods…</div>:periods.isError?<div className="error-state">{apiErrorMessage(periods.error)}</div>:periodRows.length===0?<div className="empty-state">No reconciliation periods prepared.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Period</th><th>Dates</th><th>Status</th><th>Unmatched credits at lock</th><th>Unmatched debits at lock</th><th>Unmatched settlements at lock</th><th>Action</th></tr></thead><tbody>{periodRows.map(item=><tr key={item.id}><td>{item.name}</td><td>{item.startsOn} – {item.endsOn}</td><td>{item.status}</td><td>{item.unmatchedBankCreditCountAtLock}</td><td>{item.unmatchedBankDebitCountAtLock}</td><td>{item.unmatchedProviderSettlementCountAtLock}</td><td>{item.status.toLowerCase()!=='locked'?<button className="table-action" disabled={lockPeriod.isPending} onClick={()=>lockPeriod.mutate(item.id)}>Lock period</button>:'—'}</td></tr>)}</tbody></table></div>}</section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Unmatched item ageing</h2><p>Open bank and provider items by age bucket as of {to}.</p></div></div>{ageing.isLoading?<div className="empty-state">Loading reconciliation ageing…</div>:ageing.isError?<div className="error-state">{apiErrorMessage(ageing.error)}</div>:ageingRows.length===0?<div className="empty-state">No outstanding reconciliation items.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Source</th><th>Reference</th><th>Source date</th><th>Days</th><th>Age bucket</th><th>Amount</th></tr></thead><tbody>{ageingRows.map(item=><tr key={item.sourceId}><td>{item.sourceType}</td><td>{item.reference}</td><td>{item.sourceDate}</td><td>{item.daysOutstanding}</td><td>{item.ageBucket}</td><td>{item.currencyCode} {item.amount.toFixed(2)}</td></tr>)}</tbody></table></div>}</section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Ageing escalations</h2><p>Escalations created by configured reconciliation ageing policies.</p></div></div>{escalations.isLoading?<div className="empty-state">Loading escalations…</div>:escalations.isError?<div className="error-state">{apiErrorMessage(escalations.error)}</div>:escalationRows.length===0?<div className="empty-state">No ageing escalations in this period.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Source</th><th>Reference</th><th>Level</th><th>Days outstanding</th><th>Amount</th></tr></thead><tbody>{escalationRows.map(item=><tr key={item.id}><td>{item.sourceType}</td><td>{item.reference}</td><td>{item.escalationLevel}</td><td>{item.daysOutstanding}</td><td>{item.currencyCode} {item.amount.toFixed(2)}</td></tr>)}</tbody></table></div>}</section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Reconciliation matches</h2><p>{matchRows.length} matches returned from the ledger.</p></div></div>{matches.isLoading?<div className="empty-state">Loading reconciliation matches…</div>:matches.isError?<div className="error-state">{apiErrorMessage(matches.error)}</div>:matchRows.length===0?<div className="empty-state">No bank credit matches have been created.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Bank transaction</th><th>Date</th><th>Bank credit</th><th>Provider settlement</th><th>Settlement net</th><th>Action</th></tr></thead><tbody>{matchRows.map(x=><tr key={x.id}><td>{x.bankTransactionId}</td><td>{x.bankTransactionDate}</td><td>{x.currencyCode} {x.bankCreditAmount.toFixed(2)}</td><td>{x.providerSettlementId}</td><td>{x.settlementNetAmount.toFixed(2)}</td><td><button className="table-action" disabled={unmatch.isPending} onClick={()=>unmatch.mutate(x.id)}>Unmatch</button></td></tr>)}</tbody></table></div>}</section>
  </div>;
}
