import { useCurrentBranchId } from '../../../lib/use-branch';
import { apiErrorMessage } from '../../../lib/api';
import { useOperationsPulse } from '../hooks/use-operations-pulse';

export function OperationsPulsePage() {
  const branchId = useCurrentBranchId();
  const pulse = useOperationsPulse(branchId);
  const data = pulse.data;
  const openPurchaseOrders = data?.purchaseOrders.filter(item => !['received', 'cancelled', 'closed'].includes(item.status.toLowerCase())) ?? [];
  const openInvoices = data?.invoices.filter(item => item.outstandingAmount > 0) ?? [];
  const unmatchedStock = data?.inventory.filter(item => item.onHand <= 0) ?? [];
  const unbalancedJournals = data?.journals.filter(item => Math.abs(item.totalDebits - item.totalCredits) > 0.01) ?? [];

  if (!branchId) return <div className="feature-page"><h1>Operations pulse</h1><div className="notice">Select an Operations-enabled branch to load live metrics.</div></div>;

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>BRANCH CONTROL</div><h1>Operations pulse</h1><p>Live inventory, purchasing, supplier liabilities and ledger health from branch APIs.</p></div><button className="subtle-action" onClick={() => pulse.refetch()}>Refresh data</button></div>
    {pulse.isLoading && <div className="empty-state">Loading live branch operations…</div>}
    {pulse.isError && <div className="error-state">{apiErrorMessage(pulse.error)}</div>}
    {data && <>
      <div className="metric-grid">
        <article className="metric-card"><div className="metric-top"><span>Inventory batches</span></div><strong>{data.inventory.length}</strong><small>{unmatchedStock.length} depleted or zero-on-hand batches</small></article>
        <article className="metric-card"><div className="metric-top"><span>Open purchase orders</span></div><strong>{openPurchaseOrders.length}</strong><small>Not received, closed or cancelled</small></article>
        <article className="metric-card"><div className="metric-top"><span>Outstanding invoices</span></div><strong>{openInvoices.length}</strong><small>Supplier invoices with a remaining balance</small></article>
        <article className="metric-card"><div className="metric-top"><span>Journal entries</span></div><strong>{data.journals.length}</strong><small>{unbalancedJournals.length} entries with debit/credit variance</small></article>
      </div>
      <div className="feature-columns">
        <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Purchase order workload</h2><p>Current open orders for this branch.</p></div></div>
          {openPurchaseOrders.length===0?<div className="empty-state">No open purchase orders.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Order</th><th>Supplier</th><th>Status</th><th>Expected</th></tr></thead><tbody>{openPurchaseOrders.slice(0,8).map(item=><tr key={item.id}><td>{item.orderNumber}</td><td>{item.supplierName}</td><td>{item.status}</td><td>{item.expectedDeliveryOn??'—'}</td></tr>)}</tbody></table></div>}
        </section>
        <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Supplier liabilities</h2><p>Invoices with outstanding amounts.</p></div></div>
          {openInvoices.length===0?<div className="empty-state">No outstanding supplier invoices.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Invoice</th><th>Due date</th><th>Outstanding</th><th>Status</th></tr></thead><tbody>{openInvoices.slice(0,8).map(item=><tr key={item.id}><td>{item.invoiceNumber}</td><td>{item.dueDate}</td><td>{item.outstandingAmount.toFixed(2)}</td><td>{item.status}</td></tr>)}</tbody></table></div>}
        </section>
      </div>
    </>}
  </div>;
}
