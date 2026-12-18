import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { orderEntryService, type OrderSummary } from '../../../shared/services/order-entry-api';

const PAGE_SIZE = 25;

function formatStatus(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, first => first.toUpperCase());
}

function formatCurrency(amount: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode }).format(amount);
  } catch {
    return currencyCode + ' ' + amount.toFixed(2);
  }
}

function formatDate(value?: string): string {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function capturedAmount(order: OrderSummary): number {
  return (order.payments ?? []).filter(payment => payment.status.toLowerCase() === 'captured')
    .reduce((total, payment) => total + Number(payment.amount), 0);
}

export function PosReceiptsPage() {
  const branchId = useCurrentBranchId();
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const orders = useQuery({
    queryKey: ['pos', 'branch-receipts', branchId, search, status, channel, page],
    queryFn: () => orderEntryService.listForBranch(branchId!, {
      paidOnly: true,
      search: search || undefined,
      status: status || undefined,
      channel: channel || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    enabled: Boolean(branchId),
  });

  const selectedOrder = useQuery({
    queryKey: ['pos', 'receipt-order', selectedOrderId],
    queryFn: () => orderEntryService.get(selectedOrderId!),
    enabled: Boolean(selectedOrderId),
  });

  const printHistory = useQuery({
    queryKey: ['pos', 'receipt-print-history', selectedOrderId],
    queryFn: () => orderEntryService.receiptPrintHistory(selectedOrderId!),
    enabled: Boolean(selectedOrderId),
  });

  const printReceipt = useMutation({
    mutationFn: async (orderId: string) => ({
      orderId,
      result: await orderEntryService.printReceipt(orderId) as { printNumber: number; isReprint: boolean },
    }),
    onSuccess: async ({ orderId, result }) => {
      setActionError('');
      setNotice(result.isReprint
        ? 'Receipt reprint #' + result.printNumber + ' recorded.'
        : 'Receipt print #' + result.printNumber + ' recorded.');
      await Promise.all([
        selectedOrder.refetch(),
        printHistory.refetch(),
      ]);
      window.print();
    },
    onError: error => {
      setNotice('');
      setActionError(apiErrorMessage(error));
    },
  });

  const applySearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchDraft.trim());
  };

  const result = orders.data;
  const detail = selectedOrder.data;
  const detailCurrency = detail?.currencyCode || 'INR';
  const detailCaptured = detail ? capturedAmount(detail) : 0;

  return (
    <div className="feature-page">
      <section className="feature-panel">
        <div className="feature-panel-heading">
          <div>
            <h2>Receipts</h2>
            <p>Find fully settled orders and record customer receipt prints or reprints.</p>
          </div>
          {result && <span className="status-pill">{result.totalCount} records</span>}
        </div>
        <form className="form-grid" onSubmit={applySearch}>
          <label>
            Search orders
            <input
              value={searchDraft}
              maxLength={100}
              onChange={event => setSearchDraft(event.target.value)}
              placeholder="Order number, guest, phone or table"
            />
          </label>
          <label>
            Status
            <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="Placed">Placed</option>
              <option value="Confirmed">Confirmed</option>
              <option value="InPreparation">In preparation</option>
              <option value="Ready">Ready</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>
          <label>
            Channel
            <select value={channel} onChange={event => { setChannel(event.target.value); setPage(1); }}>
              <option value="">All channels</option>
              <option value="DineIn">Dine in</option>
              <option value="Takeaway">Takeaway</option>
              <option value="Delivery">Delivery</option>
              <option value="Online">Online</option>
            </select>
          </label>
          <div>
            <button className="primary-action" type="submit">Search</button>
            <button className="subtle-action" type="button" onClick={() => {
              setSearchDraft('');
              setSearch('');
              setStatus('');
              setChannel('');
              setPage(1);
            }}>Clear filters</button>
          </div>
        </form>
      </section>

      {notice && <p className="notice" role="status">{notice}</p>}
      {actionError && <p className="error-text" role="alert">{actionError}</p>}
      {!branchId && <section className="feature-panel"><p>Select an authorized branch to view receipts.</p></section>}
      {orders.isLoading && <section className="feature-panel"><p>Loading receipts…</p></section>}
      {orders.isError && <section className="feature-panel"><p className="error-text">{apiErrorMessage(orders.error)}</p></section>}
      {result && result.items.length === 0 && <section className="feature-panel"><p>No fully settled orders match these filters.</p></section>}

      {result?.items.map(order => {
        const currencyCode = order.currencyCode || 'INR';
        const items = order.items ?? [];
        return (
          <article className="feature-panel" key={order.id}>
            <div className="feature-panel-heading">
              <div>
                <h3>{order.orderNumber || order.id}</h3>
                <p>{order.customerName || 'Walk-in customer'}{order.tableLabel ? ' · Table ' + order.tableLabel : ''}</p>
                <small>{formatStatus(order.channel || 'Unknown channel')}</small>
              </div>
              <span className="status-pill">{formatStatus(order.status)}</span>
            </div>
            <div className="form-grid">
              <div><strong>Created</strong><p>{formatDate(order.createdAtUtc)}</p></div>
              <div><strong>Total</strong><p>{formatCurrency(Number(order.grandTotal ?? order.totalAmount ?? 0), currencyCode)}</p></div>
              <div><strong>Items</strong><p>{items.reduce((count, item) => count + item.quantity, 0)} units · {items.length} lines</p></div>
            </div>
            <ul>
              {items.slice(0, 4).map(item => (
                <li key={item.id}>{item.productName} × {item.quantity} — {formatCurrency(Number(item.lineTotal), currencyCode)}</li>
              ))}
              {items.length > 4 && <li>And {items.length - 4} more lines</li>}
            </ul>
            <button className="primary-action" type="button"
              onClick={() => { setSelectedOrderId(order.id); setNotice(''); setActionError(''); }}>
              {selectedOrderId === order.id ? 'Receipt selected' : 'View receipt'}
            </button>
          </article>
        );
      })}

      {result && result.totalPages > 1 && (
        <section className="feature-panel">
          <div className="feature-panel-heading">
            <p>Page {result.page} of {result.totalPages} · {result.totalCount} total</p>
            <div>
              <button className="subtle-action" type="button" disabled={page <= 1 || orders.isFetching}
                onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button>
              <button className="subtle-action" type="button" disabled={result.page >= result.totalPages || orders.isFetching}
                onClick={() => setPage(value => value + 1)}>Next</button>
            </div>
          </div>
        </section>
      )}

      {selectedOrderId && (
        <section className="feature-panel">
          <div className="feature-panel-heading">
            <div>
              <h2>Receipt preview</h2>
              <p>{detail?.orderNumber || selectedOrderId}</p>
            </div>
            <button className="subtle-action" type="button" onClick={() => setSelectedOrderId(null)}>Close</button>
          </div>
          {selectedOrder.isLoading ? <p>Loading order details…</p>
            : selectedOrder.isError ? <p className="error-text">{apiErrorMessage(selectedOrder.error)}</p>
              : detail ? (
                <>
                  <div className="form-grid">
                    <div><strong>Customer</strong><p>{detail.customerName || 'Walk-in customer'}</p></div>
                    <div><strong>Order date</strong><p>{formatDate(detail.createdAtUtc)}</p></div>
                    <div><strong>Captured</strong><p>{formatCurrency(detailCaptured, detailCurrency)}</p></div>
                    <div><strong>Receipt print history</strong><p>{Array.isArray(printHistory.data) ? printHistory.data.length : 0} recorded print(s)</p></div>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Line total</th></tr></thead>
                      <tbody>{(detail.items ?? []).map(item => (
                        <tr key={item.id}>
                          <td>{item.productName}</td>
                          <td>{item.quantity}</td>
                          <td>{formatCurrency(Number(item.unitPrice), detailCurrency)}</td>
                          <td>{formatCurrency(Number(item.lineTotal), detailCurrency)}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Payment method</th><th>Amount</th><th>Status</th></tr></thead>
                      <tbody>{(detail.payments ?? []).map(payment => (
                        <tr key={payment.id}>
                          <td>{formatStatus(payment.method)}</td>
                          <td>{formatCurrency(Number(payment.amount), payment.currencyCode || detailCurrency)}</td>
                          <td>{formatStatus(payment.status)}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                  <p><strong>Order total: {formatCurrency(Number(detail.grandTotal ?? detail.totalAmount ?? 0), detailCurrency)}</strong></p>
                  <button className="primary-action" type="button"
                    disabled={printReceipt.isPending || selectedOrder.isLoading}
                    onClick={() => { setNotice(''); setActionError(''); printReceipt.mutate(detail.id); }}>
                    {printReceipt.isPending ? 'Recording print…' : 'Print / reprint receipt'}
                  </button>
                </>
              ) : <p>Receipt details are unavailable.</p>}
        </section>
      )}

      <section className="receipt-print-only" aria-label="POS receipt">
        {detail && (
          <>
            <h1>RESTAURANTERP</h1>
            <h2>PAYMENT RECEIPT</h2>
            <p>Order: {detail.orderNumber || detail.id}</p>
            <p>Date: {formatDate(detail.createdAtUtc)}</p>
            <p>Customer: {detail.customerName || 'Walk-in customer'}</p>
            {detail.tableLabel && <p>Table: {detail.tableLabel}</p>}
            <hr />
            {(detail.items ?? []).map(item => (
              <p key={item.id}>{item.productName} × {item.quantity} — {formatCurrency(Number(item.lineTotal), detailCurrency)}</p>
            ))}
            <hr />
            <h2>Total: {formatCurrency(Number(detail.grandTotal ?? detail.totalAmount ?? 0), detailCurrency)}</h2>
            <p>Captured: {formatCurrency(detailCaptured, detailCurrency)}</p>
            {(detail.payments ?? []).filter(payment => payment.status.toLowerCase() === 'captured').map(payment => (
              <p key={payment.id}>{formatStatus(payment.method)} · {formatCurrency(Number(payment.amount), payment.currencyCode || detailCurrency)}</p>
            ))}
            <p>Thank you for dining with us.</p>
          </>
        )}
      </section>
    </div>
  );
}
