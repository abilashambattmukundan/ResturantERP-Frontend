import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { orderEntryService } from '../../../shared/services/order-entry-api';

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

export function PosReceiptsPage() {
  const branchId = useCurrentBranchId();
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const orders = useQuery({
    queryKey: ['pos', 'branch-receipts', branchId, search, status, page],
    queryFn: () => orderEntryService.listForBranch(branchId!, {
      paidOnly: true,
      search: search || undefined,
      status: status || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    enabled: Boolean(branchId),
  });

  const printReceipt = useMutation({
    mutationFn: async (orderId: string) =>
      await orderEntryService.printReceipt(orderId) as { printNumber: number; isReprint: boolean },
    onSuccess: receipt => {
      setActionError('');
      setNotice(receipt.isReprint
        ? 'Receipt reprint #' + receipt.printNumber + ' recorded.'
        : 'Receipt print #' + receipt.printNumber + ' recorded.');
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
          <div>
            <button className="primary-action" type="submit">Search</button>
            <button className="subtle-action" type="button" onClick={() => {
              setSearchDraft('');
              setSearch('');
              setStatus('');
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
            <button
              className="primary-action"
              type="button"
              disabled={printReceipt.isPending}
              onClick={() => { setNotice(''); setActionError(''); printReceipt.mutate(order.id); }}
            >
              {printReceipt.isPending ? 'Recording print…' : 'Print / reprint receipt'}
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
    </div>
  );
}
