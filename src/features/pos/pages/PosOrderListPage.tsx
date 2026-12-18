import { useState, type FormEvent } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { posOrderService } from '../services/pos-api';

type PosOrderListMode = 'active' | 'receipts';

const PAGE_SIZE = 25;

function formatStatus(value: string) {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, first => first.toUpperCase());
}

function formatCurrency(amount: number, currencyCode: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode }).format(amount);
  } catch {
    return currencyCode + ' ' + amount.toFixed(2);
  }
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export function PosOrderListPage({ mode }: { mode: PosOrderListMode }) {
  const branchId = useCurrentBranchId();
  const isReceipts = mode === 'receipts';
  const [searchDraft, setSearchDraft] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const orders = useQuery({
    queryKey: ['pos', 'branch-orders', branchId, mode, search, status, page],
    queryFn: () => posOrderService.listBranchOrders(branchId!, {
      activeOnly: !isReceipts,
      paidOnly: isReceipts,
      search: search || undefined,
      status: status || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    enabled: Boolean(branchId),
  });

  const printReceipt = useMutation({
    mutationFn: async (orderId: string) =>
      await posOrderService.printReceipt(orderId) as { printNumber: number; isReprint: boolean },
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
  const heading = isReceipts ? 'Receipts' : 'Active Orders';

  return (
    <div className="feature-page">
      <section className="feature-panel">
        <div className="feature-panel-heading">
          <div>
            <h2>{heading}</h2>
            <p>{isReceipts
              ? 'Find orders with captured payments and print or reprint their receipts.'
              : 'View open branch orders across POS and Waiter workflows.'}</p>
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

      {!branchId && <section className="feature-panel"><p>Select an authorized branch to view orders.</p></section>}
      {orders.isLoading && <section className="feature-panel"><p>Loading {heading.toLowerCase()}…</p></section>}
      {orders.isError && <section className="feature-panel"><p className="error-text">{apiErrorMessage(orders.error)}</p></section>}
      {result && result.items.length === 0 && <section className="feature-panel"><p>No matching {heading.toLowerCase()} were found for this branch.</p></section>}

      {result?.items.map(order => (
        <article className="feature-panel" key={order.id}>
          <div className="feature-panel-heading">
            <div>
              <h3>{order.orderNumber}</h3>
              <p>{order.customerName || 'Walk-in customer'}{order.tableLabel ? ' · Table ' + order.tableLabel : ''}</p>
            </div>
            <span className="status-pill">{formatStatus(order.status)}</span>
          </div>
          <div className="form-grid">
            <div><strong>Channel</strong><p>{formatStatus(order.channel)}</p></div>
            <div><strong>Created</strong><p>{formatDate(order.createdAtUtc)}</p></div>
            <div><strong>Total</strong><p>{formatCurrency(order.grandTotal, order.currencyCode)}</p></div>
            <div><strong>Items</strong><p>{order.items.reduce((count, item) => count + item.quantity, 0)} units · {order.items.length} lines</p></div>
          </div>
          <ul>
            {order.items.slice(0, 4).map(item => (
              <li key={item.id}>{item.productName} × {item.quantity} — {formatCurrency(item.lineTotal, order.currencyCode)}</li>
            ))}
            {order.items.length > 4 && <li>And {order.items.length - 4} more lines</li>}
          </ul>
          {isReceipts && (
            <button
              className="primary-action"
              type="button"
              disabled={printReceipt.isPending}
              onClick={() => { setNotice(''); setActionError(''); printReceipt.mutate(order.id); }}
            >
              {printReceipt.isPending ? 'Recording print…' : 'Print receipt'}
            </button>
          )}
        </article>
      ))}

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
