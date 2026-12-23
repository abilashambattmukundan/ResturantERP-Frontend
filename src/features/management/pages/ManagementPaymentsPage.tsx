import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CreditCard, RefreshCw, Search, WalletCards } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { getBranches, type BranchChoice } from '../../../lib/identity';
import {
  managementOperationsService,
  type ManagementPayment,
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

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function label(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ')
    .replace(/^\w/, character => character.toUpperCase());
}

export function ManagementPaymentsPage() {
  const [branchId, setBranchId] = useState('');
  const [status, setStatus] = useState('');
  const [method, setMethod] = useState('');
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
            <select value={branchId} onChange={event => { setBranchId(event.target.value); setPage(1); }}>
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
        {!validWindow && <p className="error-text" role="alert">Choose a valid date window with the end on or after the start.</p>}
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
                <th>Created</th><th>Captured</th><th>Refunded</th>
              </tr></thead>
              <tbody>
                {items.map((payment: ManagementPayment) => (
                  <tr key={payment.paymentId}>
                    <td><b>{payment.orderNumber}</b><small className="table-secondary">{payment.branchName} · {payment.branchCode}</small></td>
                    <td><span className="management-payment-method"><CreditCard size={14} aria-hidden="true" /> {label(payment.method)}</span></td>
                    <td><span className={'status-pill management-payment-status status-' + payment.status.toLowerCase()}>{label(payment.status)}</span></td>
                    <td><b>{formatMoney(payment.amount, payment.currencyCode)}</b></td>
                    <td>{formatDate(payment.createdAtUtc)}</td>
                    <td>{formatDate(payment.capturedAtUtc)}</td>
                    <td>{formatDate(payment.refundedAtUtc)}</td>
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
      </section>
      <p className="muted-copy management-operations-footnote">
        This is a read-only transaction listing. Refund initiation, gateway reconciliation and settlement posting remain in the
        controlled POS and Operations finance workflows. Provider IDs and private payment credentials are not exposed here.
      </p>
    </div>
  );
}
