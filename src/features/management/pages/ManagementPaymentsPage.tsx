import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, Eye, RefreshCw, Search, WalletCards, X } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { getBranches, type BranchChoice } from '../../../lib/identity';
import { createManagementUtcDateRange } from '../utils/management-date-range';
import {
  managementOperationsService,
  type ManagementPayment,
  type ManagementPaymentDetail,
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

function PaymentDetailPanel({ payment, onClose, timeZoneId }: { payment: ManagementPaymentDetail; onClose: () => void; timeZoneId: string }) {
  return (
    <section className="management-detail-panel" aria-label={'Payment detail for ' + payment.orderNumber}>
      <div className="management-detail-panel-heading">
        <div>
          <span className="section-overline">READ-ONLY PAYMENT DETAIL</span>
          <h2>{payment.orderNumber}</h2>
          <p>{payment.branchName} · {payment.branchCode} · {label(payment.method)}</p>
        </div>
        <button className="subtle-action" type="button" onClick={onClose} aria-label="Close payment details">
          <X size={16} aria-hidden="true" /> Close
        </button>
      </div>
      <div className="management-detail-grid">
        <div><span>Payment status</span><strong>{label(payment.status)}</strong></div>
        <div><span>Amount</span><strong>{formatMoney(payment.amount, payment.currencyCode)}</strong></div>
        <div><span>Currency</span><strong>{payment.currencyCode}</strong></div>
        <div><span>Method</span><strong>{label(payment.method)}</strong></div>
      </div>
      <div className="management-detail-meta">
        <div><span>Created</span><strong>{formatDate(payment.createdAtUtc, timeZoneId)}</strong></div>
        <div><span>Last updated</span><strong>{formatDate(payment.updatedAtUtc, timeZoneId)}</strong></div>
        <div><span>Captured</span><strong>{formatDate(payment.capturedAtUtc, timeZoneId)}</strong></div>
        <div><span>Refunded</span><strong>{formatDate(payment.refundedAtUtc, timeZoneId)}</strong></div>
        <div><span>Order reference</span><strong>{payment.orderNumber}</strong></div>
      </div>
      <p className="management-detail-readonly-note">
        Payment detail is provided for oversight only. Gateway identifiers, private credentials and idempotency keys are not displayed.
      </p>
    </section>
  );
}

export function ManagementPaymentsPage() {
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedPaymentId, setSelectedPaymentId] = useState('');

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

  const payments = useQuery({
    queryKey: ['management', 'payments', branchId, status, method, fromUtc, toUtc, search, page],
    queryFn: () => managementOperationsService.payments({
      ...(branchId ? { branchId } : {}),
      ...(status ? { status } : {}),
      ...(method ? { method } : {}),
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

  const paymentDetail = useQuery({
    queryKey: ['management', 'payment-detail', selectedPaymentId],
    queryFn: () => managementOperationsService.paymentDetail(selectedPaymentId),
    enabled: Boolean(selectedPaymentId),
    staleTime: 15_000,
  });

  const items = payments.data?.items ?? [];
  const refresh = () => { void Promise.all([branches.refetch(), payments.refetch()]); };

  return (
    <div className="feature-page management-operations-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />ORGANIZATION FINANCE</div>
          <h1>Payments</h1>
          <p>Review payment attempts, captures and refunds across Management-enabled branches.</p>
        </div>
        <button className="subtle-action" type="button" onClick={refresh} disabled={payments.isFetching || !validWindow}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh
        </button>
      </div>

      <section className="feature-panel">
        <div className="management-operations-filters">
          <label>Branch
            <select value={branchId} onChange={event => { setBranchId(event.target.value); setSelectedPaymentId(''); setPage(1); }}>
              <option value="">All Management-enabled branches</option>
              {(branches.data ?? []).map(branch => (
                <option key={branch.id} value={branch.id}>{branch.name} · {branch.code ?? branch.id.slice(0, 8)}</option>
              ))}
            </select>
          </label>
          <label className="management-operations-search">Search order or branch
            <span className="input-with-icon"><Search size={15} aria-hidden="true" />
              <input type="search" maxLength={100} value={search}
                onChange={event => { setSearch(event.target.value); setPage(1); }}
                placeholder="Order number or branch" />
            </span>
          </label>
          <label>Status
            <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
              <option value="">All statuses</option>
              <option value="Pending">Pending</option>
              <option value="Captured">Captured</option>
              <option value="Failed">Failed</option>
              <option value="RefundPending">Refund pending</option>
              <option value="Refunded">Refunded</option>
            </select>
          </label>
          <label>Method
            <select value={method} onChange={event => { setMethod(event.target.value); setPage(1); }}>
              <option value="">All methods</option>
              <option value="Cash">Cash</option>
              <option value="Card">Card</option>
              <option value="Upi">UPI</option>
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
        {payments.isLoading ? (
          <div className="empty-state" role="status">Loading organization payments…</div>
        ) : payments.isError ? (
          <div className="error-state" role="alert">{apiErrorMessage(payments.error)}</div>
        ) : items.length === 0 ? (
          <div className="management-operations-empty">
            <WalletCards size={24} aria-hidden="true" />
            <strong>No payment transactions found</strong>
            <span>No transactions match the selected filters and Management branch access.</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table management-operations-table">
              <thead><tr>
                <th>Order / branch</th><th>Method</th><th>Status</th><th>Amount</th>
                <th>Created</th><th>Captured</th><th>Refunded</th><th>Details</th>
              </tr></thead>
              <tbody>
                {items.map((payment: ManagementPayment) => (
                  <tr key={payment.paymentId}>
                    <td><b>{payment.orderNumber}</b><small className="table-secondary">{payment.branchName} · {payment.branchCode}</small></td>
                    <td><span className="management-payment-method"><CreditCard size={14} aria-hidden="true" /> {label(payment.method)}</span></td>
                    <td><span className={'status-pill management-payment-status status-' + payment.status.toLowerCase()}>{label(payment.status)}</span></td>
                    <td><b>{formatMoney(payment.amount, payment.currencyCode)}</b></td>
                    <td>{formatDate(payment.createdAtUtc, filterTimeZone)}</td>
                    <td>{formatDate(payment.capturedAtUtc, filterTimeZone)}</td>
                    <td>{formatDate(payment.refundedAtUtc, filterTimeZone)}</td>
                    <td>
                      <button className="subtle-action management-detail-open" type="button"
                        aria-expanded={selectedPaymentId === payment.paymentId}
                        onClick={() => setSelectedPaymentId(value => value === payment.paymentId ? '' : payment.paymentId)}>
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
          <span>{payments.data ? payments.data.totalCount.toLocaleString() + ' transactions' : ' '}</span>
          <div>
            <button className="subtle-action" type="button" disabled={page <= 1 || payments.isFetching}
              onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button>
            <span>Page {payments.data?.page ?? page} of {Math.max(1, payments.data?.totalPages ?? 1)}</span>
            <button className="subtle-action" type="button"
              disabled={!payments.data || page >= payments.data.totalPages || payments.isFetching}
              onClick={() => setPage(value => value + 1)}>Next</button>
          </div>
        </div>

        {selectedPaymentId && (
          <div className="management-detail-container">
            {paymentDetail.isLoading ? <div className="empty-state" role="status">Loading payment detail…</div> :
              paymentDetail.isError ? <div className="error-state" role="alert">{apiErrorMessage(paymentDetail.error)}</div> :
                paymentDetail.data ? <PaymentDetailPanel payment={paymentDetail.data} timeZoneId={filterTimeZone} onClose={() => setSelectedPaymentId('')} /> : null}
          </div>
        )}
      </section>
      <p className="muted-copy management-operations-footnote">
        This is a read-only transaction listing. Refund initiation, gateway reconciliation and settlement posting remain in the
        controlled POS and Operations finance workflows. Provider IDs and private payment credentials are not exposed here.
      </p>
    </div>
  );
}
