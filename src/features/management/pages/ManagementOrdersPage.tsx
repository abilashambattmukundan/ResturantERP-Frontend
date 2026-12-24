import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, RefreshCw, Search, ShoppingBag, X } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { getBranches, type BranchChoice } from '../../../lib/identity';
import { createManagementUtcDateRange } from '../utils/management-date-range';
import {
  managementOperationsService,
  type ManagementOrder,
  type ManagementOrderDetail,
} from '../services/management-api';

const PAGE_SIZE = 25;

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return currency + ' ' + amount.toFixed(2);
  }
}

function formatDate(value?: string | null, timeZone?: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unavailable';
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }
}

function label(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ')
    .replace(/^\w/, character => character.toUpperCase());
}

function OrderDetailPanel({ order, onClose, timeZoneId }: { order: ManagementOrderDetail; onClose: () => void; timeZoneId: string }) {
  return (
    <section className="management-detail-panel" aria-label={'Order detail for ' + order.orderNumber}>
      <div className="management-detail-panel-heading">
        <div>
          <span className="section-overline">READ-ONLY ORDER DETAIL</span>
          <h2>{order.orderNumber}</h2>
          <p>{order.branchName} · {order.branchCode} · {label(order.channel)}</p>
        </div>
        <button className="subtle-action" type="button" onClick={onClose} aria-label="Close order details">
          <X size={16} aria-hidden="true" /> Close
        </button>
      </div>

      <div className="management-detail-grid">
        <div><span>Order status</span><strong>{label(order.status)}</strong></div>
        <div><span>Payment state</span><strong>{label(order.paymentState)}</strong></div>
        <div><span>Subtotal</span><strong>{formatMoney(order.subtotal, order.currencyCode)}</strong></div>
        <div><span>Tax</span><strong>{formatMoney(order.taxTotal, order.currencyCode)}</strong></div>
        <div><span>Order total</span><strong>{formatMoney(order.grandTotal, order.currencyCode)}</strong></div>
        <div><span>Net paid</span><strong>{formatMoney(order.netPaidAmount, order.currencyCode)}</strong></div>
        <div><span>Amount due</span><strong>{formatMoney(order.amountDue, order.currencyCode)}</strong></div>
        <div><span>Discount approval</span><strong>{label(order.discountApprovalStatus)}</strong></div>
      </div>

      <div className="management-detail-meta">
        <div><span>Created</span><strong>{formatDate(order.createdAtUtc, timeZoneId)}</strong></div>
        <div><span>Last updated</span><strong>{formatDate(order.updatedAtUtc, timeZoneId)}</strong></div>
        <div><span>Cancelled</span><strong>{formatDate(order.cancelledAtUtc, timeZoneId)}</strong></div>
        <div><span>Table</span><strong>{order.tableLabel || order.tableCodeSnapshot || '—'}</strong></div>
        <div><span>Dining area</span><strong>{order.diningAreaNameSnapshot || '—'}</strong></div>
      </div>

      {(order.discountPolicyNameSnapshot || order.discountReason || order.discountAmount > 0) && (
        <div className="management-detail-note">
          <b>{order.discountPolicyNameSnapshot || 'Discount details'}</b>
          <span>{order.discountAmount > 0 ? formatMoney(order.discountAmount, order.currencyCode) : 'No discount amount recorded'}</span>
          {order.discountReason && <p>{order.discountReason}</p>}
          <small>Requested {formatDate(order.discountRequestedAtUtc, timeZoneId)} · Approved {formatDate(order.discountApprovedAtUtc, timeZoneId)} · Rejected {formatDate(order.discountRejectedAtUtc, timeZoneId)}</small>
        </div>
      )}

      <div className="management-detail-section">
        <h3>Order items <span>{order.items.length}</span></h3>
        {order.items.length === 0 ? <div className="empty-state">No line items are attached to this order.</div> : (
          <div className="table-wrap">
            <table className="data-table management-operations-table">
              <thead><tr><th>Item</th><th>Quantity</th><th>Unit price</th><th>Tax</th><th>Line total</th></tr></thead>
              <tbody>{order.items.map(line => (
                <tr key={line.lineId}>
                  <td><b>{line.productName}</b><small className="table-secondary">{line.sku}</small></td>
                  <td>{line.quantity.toLocaleString()}</td>
                  <td>{formatMoney(line.unitPrice, order.currencyCode)}</td>
                  <td>{formatMoney(line.taxAmount, order.currencyCode)} <small className="table-secondary">{line.taxRatePercent}%</small></td>
                  <td><b>{formatMoney(line.lineTotal, order.currencyCode)}</b></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      <div className="management-detail-section">
        <h3>Payment history <span>{order.payments.length}</span></h3>
        {order.payments.length === 0 ? <div className="empty-state">No payment attempts are linked to this order.</div> : (
          <div className="table-wrap">
            <table className="data-table management-operations-table">
              <thead><tr><th>Method</th><th>Status</th><th>Amount</th><th>Created</th><th>Captured</th><th>Refunded</th></tr></thead>
              <tbody>{order.payments.map(payment => (
                <tr key={payment.paymentId}>
                  <td>{label(payment.method)}</td>
                  <td><span className="status-pill">{label(payment.status)}</span></td>
                  <td>{formatMoney(payment.amount, payment.currencyCode)}</td>
                  <td>{formatDate(payment.createdAtUtc, timeZoneId)}</td>
                  <td>{formatDate(payment.capturedAtUtc, timeZoneId)}</td>
                  <td>{formatDate(payment.refundedAtUtc, timeZoneId)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

export function ManagementOrdersPage() {
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState('');

  const branches = useQuery<BranchChoice[]>({
    queryKey: ['management', 'operational-branches'],
    queryFn: getBranches,
    staleTime: 30_000,
  });

  const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const selectedBranch = branches.data?.find(branch => branch.id === branchId);
  const filterTimeZone = branchId
    ? selectedBranch?.timeZoneId || deviceTimeZone
    : deviceTimeZone;
  const dateRange = createManagementUtcDateRange(fromDate, toDate, filterTimeZone);
  const fromUtc = dateRange.fromUtc;
  const toUtc = dateRange.toUtc;
  const validWindow = (!branchId || Boolean(selectedBranch)) && dateRange.isValid;
  const dateTimeZoneHint = !branchId
    ? 'All branches: dates use your device time zone (' + deviceTimeZone + ').'
    : selectedBranch?.timeZoneId
      ? 'Dates use the selected branch time zone (' + selectedBranch.timeZoneId + ').'
      : selectedBranch
      ? 'Branch time zone is unavailable; dates use your device time zone (' + deviceTimeZone + ').'
      : branches.isLoading
        ? 'Loading the selected branch time zone…'
        : 'Selected branch is unavailable. Refresh branch access to continue.';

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

  const orderDetail = useQuery({
    queryKey: ['management', 'order-detail', selectedOrderId],
    queryFn: () => managementOperationsService.orderDetail(selectedOrderId),
    enabled: Boolean(selectedOrderId),
    staleTime: 15_000,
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
            <select value={branchId} onChange={event => { setBranchId(event.target.value); setSelectedOrderId(''); setPage(1); }}>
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
        <p className="muted-copy management-date-timezone-note">{dateTimeZoneHint}</p>
        {!validWindow && <p className="error-text" role="alert">Choose a valid date window and ensure the selected branch time zone is available.</p>}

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
                <th>Discount approval</th><th>Order total</th><th>Net paid</th><th>Amount due</th><th>Details</th>
              </tr></thead>
              <tbody>
                {items.map((order: ManagementOrder) => (
                  <tr key={order.orderId}>
                    <td><b>{order.orderNumber}</b><small className="table-secondary">{order.branchName} · {order.branchCode}</small></td>
                    <td>{formatDate(order.createdAtUtc, filterTimeZone)}</td>
                    <td>{label(order.channel)}</td>
                    <td><span className="status-pill">{label(order.status)}</span></td>
                    <td>{label(order.discountApprovalStatus)}</td>
                    <td>{formatMoney(order.grandTotal, order.currencyCode)}</td>
                    <td>{formatMoney(order.netPaidAmount, order.currencyCode)}</td>
                    <td><b className={order.amountDue > 0 ? 'management-amount-due' : 'management-stock-available'}>
                      {formatMoney(order.amountDue, order.currencyCode)}
                    </b><small className="table-secondary">{label(order.paymentState)}</small></td>
                    <td>
                      <button className="subtle-action management-detail-open" type="button"
                        aria-expanded={selectedOrderId === order.orderId}
                        onClick={() => setSelectedOrderId(value => value === order.orderId ? '' : order.orderId)}>
                        <Eye size={15} aria-hidden="true" /> Details
                      </button>
                    </td>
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

        {selectedOrderId && (
          <div className="management-detail-container">
            {orderDetail.isLoading ? <div className="empty-state" role="status">Loading order detail…</div> :
              orderDetail.isError ? <div className="error-state" role="alert">{apiErrorMessage(orderDetail.error)}</div> :
                orderDetail.data ? <OrderDetailPanel order={orderDetail.data} timeZoneId={filterTimeZone} onClose={() => setSelectedOrderId('')} /> : null}
          </div>
        )}
      </section>
      <p className="muted-copy management-operations-footnote">
        Gross captured and refunded amounts are calculated from the linked payment transactions. This workspace is for oversight;
        confirming or cancelling orders remains in the authorized POS or Waiter application.
      </p>
    </div>
  );
}
