import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search, ShoppingBag } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { getBranches, type BranchChoice } from '../../../lib/identity';
import {
  managementOperationsService,
  type ManagementOrder,
} from '../services/management-api';

const PAGE_SIZE = 25;

function localDayStartUtc(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function localDayEndExclusiveUtc(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value + 'T00:00:00');
  if (Number.isNaN(date.getTime())) return undefined;
  date.setDate(date.getDate() + 1);
  return date.toISOString();
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return currency + ' ' + amount.toFixed(2);
  }
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function label(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ')
    .replace(/^\w/, character => character.toUpperCase());
}

export function ManagementOrdersPage() {
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const branches = useQuery<BranchChoice[]>({
    queryKey: ['management', 'operational-branches'],
    queryFn: getBranches,
    staleTime: 30_000,
  });

  const fromUtc = localDayStartUtc(fromDate);
  const toUtc = localDayEndExclusiveUtc(toDate);
  const validWindow = Boolean(!fromDate || fromUtc) && Boolean(!toDate || toUtc) &&
    (!fromUtc || !toUtc || new Date(toUtc).getTime() > new Date(fromUtc).getTime());

  const orders = useQuery({
    queryKey: ['management', 'orders', branchId, status, channel, fromUtc, toUtc, search, page],
    queryFn: () => managementOperationsService.orders({
      ...(branchId ? { branchId } : {}),
      ...(status ? { status } : {}),
      ...(channel ? { channel } : {}),
      ...(fromUtc ? { fromUtc } : {}),
      ...(toUtc ? { toUtc } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
      page,
      pageSize: PAGE_SIZE,
    }),
    enabled: validWindow,
    staleTime: 10_000,
    refetchInterval: 20_000,
  });

  const items = orders.data?.items ?? [];
  const refresh = () => { void Promise.all([branches.refetch(), orders.refetch()]); };

  return (
    <div className="feature-page management-operations-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />ORGANIZATION SERVICE</div>
          <h1>Orders</h1>
          <p>Monitor order lifecycle and settlement balance across Management-enabled branches.</p>
        </div>
        <button className="subtle-action" type="button" onClick={refresh} disabled={orders.isFetching || !validWindow}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh
        </button>
      </div>

      <section className="feature-panel">
        <div className="management-operations-filters management-order-filters">
          <label>Branch
            <select value={branchId} onChange={event => { setBranchId(event.target.value); setPage(1); }}>
              <option value="">All Management-enabled branches</option>
              {(branches.data ?? []).map(branch => (
                <option key={branch.id} value={branch.id}>{branch.name} · {branch.code ?? branch.id.slice(0, 8)}</option>
              ))}
            </select>
          </label>
          <label>Search order or branch
            <span className="input-with-icon"><Search size={15} aria-hidden="true" />
              <input type="search" maxLength={100} value={search}
                onChange={event => { setSearch(event.target.value); setPage(1); }}
                placeholder="Order number or branch" />
            </span>
          </label>
          <label>Status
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
          <label>Channel
            <select value={channel} onChange={event => { setChannel(event.target.value); setPage(1); }}>
              <option value="">All channels</option>
              <option value="DineIn">Dine in</option>
              <option value="Takeaway">Takeaway</option>
              <option value="Delivery">Delivery</option>
              <option value="Online">Online</option>
            </select>
          </label>
          <label>From date
            <input type="date" value={fromDate} max={toDate || undefined}
              onChange={event => { setFromDate(event.target.value); setPage(1); }} />
          </label>
          <label>To date
            <input type="date" value={toDate} min={fromDate || undefined}
              onChange={event => { setToDate(event.target.value); setPage(1); }} />
          </label>
        </div>

        {branches.isError && <div className="error-state" role="alert">{apiErrorMessage(branches.error)}</div>}
        {!validWindow && <p className="error-text" role="alert">Choose a valid date window with the end on or after the start.</p>}

        {orders.isLoading ? (
          <div className="empty-state" role="status">Loading organization orders…</div>
        ) : orders.isError ? (
          <div className="error-state" role="alert">{apiErrorMessage(orders.error)}</div>
        ) : items.length === 0 ? (
          <div className="management-operations-empty">
            <ShoppingBag size={24} aria-hidden="true" />
            <strong>No orders found</strong>
            <span>No orders match the selected filters and Management branch access.</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table management-operations-table">
              <thead><tr>
                <th>Order / branch</th><th>Created</th><th>Channel</th><th>Order status</th>
                <th>Discount approval</th><th>Order total</th><th>Net paid</th><th>Amount due</th>
              </tr></thead>
              <tbody>
                {items.map((order: ManagementOrder) => (
                  <tr key={order.orderId}>
                    <td><b>{order.orderNumber}</b><small className="table-secondary">{order.branchName} · {order.branchCode}</small></td>
                    <td>{formatDate(order.createdAtUtc)}</td>
                    <td>{label(order.channel)}</td>
                    <td><span className="status-pill">{label(order.status)}</span></td>
                    <td>{label(order.discountApprovalStatus)}</td>
                    <td>{formatMoney(order.grandTotal, order.currencyCode)}</td>
                    <td>{formatMoney(order.netPaidAmount, order.currencyCode)}</td>
                    <td><b className={order.amountDue > 0 ? 'management-amount-due' : 'management-stock-available'}>
                      {formatMoney(order.amountDue, order.currencyCode)}
                    </b><small className="table-secondary">{label(order.paymentState)}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="management-operations-pagination">
          <span>{orders.data ? orders.data.totalCount.toLocaleString() + ' orders' : ' '}</span>
          <div>
            <button className="subtle-action" type="button" disabled={page <= 1 || orders.isFetching}
              onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button>
            <span>Page {orders.data?.page ?? page} of {Math.max(1, orders.data?.totalPages ?? 1)}</span>
            <button className="subtle-action" type="button"
              disabled={!orders.data || page >= orders.data.totalPages || orders.isFetching}
              onClick={() => setPage(value => value + 1)}>Next</button>
          </div>
        </div>
      </section>
      <p className="muted-copy management-operations-footnote">
        Gross captured and refunded amounts are calculated from the linked payment transactions. This workspace is for oversight;
        confirming or cancelling orders remains in the authorized POS or Waiter application.
      </p>
    </div>
  );
}
