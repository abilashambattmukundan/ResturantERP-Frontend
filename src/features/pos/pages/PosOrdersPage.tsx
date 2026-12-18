import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orderEntryService, type OrderListItem, type OrderSummary } from '../../../shared/services/order-entry-api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { apiErrorMessage } from '../../../lib/api';

type Props = { mode: 'orders' | 'receipts' };
const today = new Date().toISOString().slice(0, 10);
const monthStart = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
const money = (currency: string, value: number) => currency + ' ' + Number(value ?? 0).toFixed(2);

export function PosOrdersPage({ mode }: Props) {
  const branchId = useCurrentBranchId();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [selectedId, setSelectedId] = useState('');
  const [message, setMessage] = useState('');

  const filters = useMemo(() => ({
    status: status || undefined,
    channel: channel || undefined,
    fromUtc: from ? new Date(from + 'T00:00:00').toISOString() : undefined,
    toUtc: to ? new Date(to + 'T23:59:59.999').toISOString() : undefined,
    search: search.trim() || undefined,
    take: 100,
  }), [status, channel, from, to, search]);

  const orders = useQuery({
    queryKey: ['pos', mode, 'branch-orders', branchId, filters],
    queryFn: () => orderEntryService.listBranchOrders(branchId, filters),
    enabled: Boolean(branchId && (!from || !to || from <= to)),
  });
  const selected = useQuery({
    queryKey: ['pos', 'order-detail', selectedId],
    queryFn: () => orderEntryService.get(selectedId),
    enabled: Boolean(selectedId),
  });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['pos', mode, 'branch-orders', branchId] }),
      qc.invalidateQueries({ queryKey: ['pos', 'order-detail', selectedId] }),
    ]);
  };
  const confirm = useMutation({
    mutationFn: () => orderEntryService.confirm(selectedId),
    onSuccess: async () => { setMessage('Order confirmed and sent to the kitchen.'); await refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const cancel = useMutation({
    mutationFn: () => orderEntryService.cancel(selectedId, { reason: 'Cancelled by cashier from active orders.' }),
    onSuccess: async () => { setMessage('Order cancellation recorded.'); await refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const print = useMutation({
    mutationFn: () => orderEntryService.printReceipt(selectedId),
    onSuccess: async () => {
      setMessage('Receipt print recorded. Reprints are audit logged.');
      await qc.invalidateQueries({ queryKey: ['pos', 'order-detail', selectedId] });
      window.print();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const rows = (orders.data ?? []) as OrderListItem[];
  const order = selected.data as OrderSummary | undefined;
  const captured = (order?.payments ?? []).filter(x => x.status.toLowerCase() === 'captured')
    .reduce((sum, payment) => sum + payment.amount, 0);
  const canPrint = captured > 0;
  const pending = ['placed', 'confirmed', 'preparing', 'ready'].includes((order?.status ?? '').toLowerCase());

  if (!branchId) return <div className="feature-page"><h1>{mode === 'receipts' ? 'Receipts' : 'Active orders'}</h1><div className="notice">Select a POS-authorized branch first.</div></div>;

  return <div className="feature-page">
    <div className="page-heading">
      <div>
        <div className="eyebrow"><span className="eyebrow-line"/>{mode === 'receipts' ? 'POS RECEIPT ARCHIVE' : 'POS ORDER MANAGEMENT'}</div>
        <h1>{mode === 'receipts' ? 'Receipts & reprints' : 'Active orders'}</h1>
        <p>{mode === 'receipts' ? 'Find paid orders and print an audited receipt or reprint.' : 'Search branch orders, review order details and continue cashier actions.'}</p>
      </div>
      <Link className="subtle-action" to="/modules/register">Open register</Link>
    </div>

    {message && <p className="success-text" role="status">{message}</p>}
    {from && to && from > to && <p className="error-text" role="alert">The end date must be on or after the start date.</p>}
    <section className="feature-panel">
      <div className="form-grid">
        <label className="span-two">Search order, customer, phone or table<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Order number, customer or table"/></label>
        <label>Status<select value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{['Placed','Confirmed','Preparing','Ready','Completed','Cancelled'].map(x => <option key={x} value={x[0].toLowerCase()+x.slice(1)}>{x}</option>)}</select></label>
        <label>Channel<select value={channel} onChange={e => setChannel(e.target.value)}><option value="">All channels</option><option value="DineIn">Dine in</option><option value="Takeaway">Takeaway</option><option value="Delivery">Delivery</option><option value="Online">Online</option></select></label>
        <label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)}/></label>
        <label>To<input type="date" value={to} onChange={e => setTo(e.target.value)}/></label>
      </div>
      <div className="action-row"><button className="subtle-action" onClick={() => orders.refetch()} disabled={orders.isFetching}>Refresh orders</button><span className="muted">{rows.length} order(s) shown · maximum 100 per search</span></div>
    </section>

    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>{mode === 'receipts' ? 'Orders with payment history' : 'Branch order register'}</h2><p>Select an order to inspect its items, payments and available actions.</p></div></div>
      {orders.isLoading ? <div className="empty-state">Loading branch orders…</div>
        : orders.isError ? <div className="error-state">{apiErrorMessage(orders.error)}</div>
        : rows.length === 0 ? <div className="empty-state">No orders match the selected filters.</div>
        : <div className="table-wrap"><table className="data-table"><thead><tr><th>Order</th><th>Created</th><th>Customer / table</th><th>Channel</th><th>Items</th><th>Total</th><th>Status</th></tr></thead><tbody>
          {rows.map(row => <tr key={row.id} className={selectedId === row.id ? 'selected-row' : ''}>
            <td><button className="table-action" onClick={() => { setSelectedId(row.id); setMessage(''); }}>{row.orderNumber}</button></td>
            <td>{new Date(row.createdAtUtc).toLocaleString()}</td>
            <td>{row.customerName || row.tableLabel || 'Guest'}{row.tableLabel && row.customerName ? <small className="table-sub">Table {row.tableLabel}</small> : null}</td>
            <td>{row.channel}</td><td>{row.itemCount}</td><td>{money(row.currencyCode,row.grandTotal)}</td><td>{row.status}</td>
          </tr>)}
        </tbody></table></div>}
    </section>

    {selectedId && <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Order details</h2><p>{order?.orderNumber ?? selectedId}</p></div><button className="subtle-action" onClick={() => setSelectedId('')}>Close details</button></div>
      {selected.isLoading ? <div className="empty-state">Loading order details…</div>
        : selected.isError ? <div className="error-state">{apiErrorMessage(selected.error)}</div>
        : order ? <>
          <div className="kitchen-stats"><div><span>STATUS</span><b>{order.status}</b></div><div><span>SUBTOTAL</span><b>{money(order.currencyCode ?? 'INR',order.subtotal ?? 0)}</b></div><div><span>TAX</span><b>{money(order.currencyCode ?? 'INR',order.taxTotal ?? 0)}</b></div><div><span>TOTAL</span><b>{money(order.currencyCode ?? 'INR',order.grandTotal ?? 0)}</b></div></div>
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Line total</th></tr></thead><tbody>{(order.items ?? []).map(item => <tr key={item.id}><td>{item.productName}</td><td>{item.quantity}</td><td>{money(order.currencyCode ?? 'INR',item.unitPrice)}</td><td>{money(order.currencyCode ?? 'INR',item.lineTotal)}</td></tr>)}</tbody></table></div>
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Payment method</th><th>Amount</th><th>Status</th><th>Captured at</th></tr></thead><tbody>{(order.payments ?? []).map(payment => <tr key={payment.id}><td>{payment.method}</td><td>{money(payment.currencyCode,payment.amount)}</td><td>{payment.status}</td><td>{payment.createdAtUtc ? new Date(payment.createdAtUtc).toLocaleString() : '—'}</td></tr>)}</tbody></table></div>
          <div className="action-row">
            {order.status.toLowerCase() === 'placed' && <button className="primary-action" disabled={confirm.isPending} onClick={() => confirm.mutate()}>Confirm & send to kitchen</button>}
            {pending && order.status.toLowerCase() === 'placed' && <button className="subtle-action danger" disabled={cancel.isPending} onClick={() => cancel.mutate()}>Cancel order</button>}
            {canPrint && <button className="subtle-action" disabled={print.isPending} onClick={() => print.mutate()}>{print.isPending ? 'Recording print…' : 'Print / reprint receipt'}</button>}
            <button className="subtle-action" onClick={() => { void selected.refetch(); }}>Refresh order</button>
            <Link className="subtle-action" to="/modules/register">Continue in register</Link>
          </div>
          {!canPrint && <p className="muted">A receipt can be printed after at least one payment is captured.</p>}
          <section className="receipt-print-only" aria-label="POS receipt">
            <h1>RESTAURANTERP</h1><h2>PAYMENT RECEIPT</h2>
            <p>Order: {order.orderNumber}</p><p>Date: {order.createdAtUtc ? new Date(order.createdAtUtc).toLocaleString() : '—'}</p>
            {(order.items ?? []).map(item => <p key={item.id}>{item.productName} × {item.quantity} — {money(order.currencyCode ?? 'INR',item.lineTotal)}</p>)}
            <h2>Total: {money(order.currencyCode ?? 'INR',order.grandTotal ?? 0)}</h2>
            {(order.payments ?? []).filter(x=>x.status.toLowerCase()==='captured').map(payment=><p key={payment.id}>{payment.method} · {money(payment.currencyCode,payment.amount)}</p>)}
          </section>
        </> : <div className="empty-state">Select an order from the register.</div>}
    </section>}
  </div>;
}
