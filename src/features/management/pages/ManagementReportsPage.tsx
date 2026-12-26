import { useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, BarChart3, Building2, CreditCard, ReceiptText } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import {
  managementAnalyticsService,
  type ManagementBranchSales,
  type ManagementCurrencyTotal,
  type ManagementSalesHour,
} from '../services/management-api';
import {
  createDefaultManagementReportRange,
  isValidManagementReportRange,
  toUtcDateTime,
  type ManagementReportRange,
} from '../utils/management-report-range';

function formatMoney(value: ManagementCurrencyTotal): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: value.currencyCode,
    }).format(value.amount);
  } catch {
    return value.currencyCode + ' ' + value.amount.toFixed(2);
  }
}

function formatTotals(values: readonly ManagementCurrencyTotal[]): string {
  return values.length ? values.map((item) => item.count + ' · ' + formatMoney(item)).join(' / ') : 'No activity';
}


function formatLabel(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ')
    .replace(/^\w/, character => character.toUpperCase());
}

function formatAmount(amount: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode }).format(amount);
  } catch {
    return currencyCode + ' ' + amount.toFixed(2);
  }
}

function formatLocalTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatHour(hour: number): string { return String(hour).padStart(2, '0') + ':00'; }

function BranchRow({ branch }: { branch: ManagementBranchSales }) {
  return (
    <tr>
      <td>
        <b>{branch.branchName}</b>
        <small className="table-secondary">{branch.branchCode} · {branch.timeZoneId}</small>
      </td>
      <td><span className={'status-pill ' + (branch.isActive ? 'status-active' : '')}>
        {branch.isActive ? 'Active' : 'Inactive'}
      </span></td>
      <td>{branch.orderCount.toLocaleString()}</td>
      <td>{formatTotals(branch.orderValueByCurrency)}</td>
      <td>{formatTotals(branch.capturedPaymentsByCurrency)}</td>
      <td>{formatTotals(branch.refundedPaymentsByCurrency)}</td>
    </tr>
  );
}

function MetricCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span>{label}</span><span className="metric-icon">{icon}</span></div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

export function ManagementReportsPage() {
  const initialRange = createDefaultManagementReportRange();
  const [draftRange, setDraftRange] = useState<ManagementReportRange>(initialRange);
  const [appliedRange, setAppliedRange] = useState<ManagementReportRange>(initialRange);
  const draftIsValid = isValidManagementReportRange(draftRange.from, draftRange.to);
  const fromUtc = toUtcDateTime(appliedRange.from);
  const toUtc = toUtcDateTime(appliedRange.to);
  const appliedRangeIsValid = Boolean(fromUtc && toUtc && new Date(toUtc).getTime() > new Date(fromUtc).getTime());

  const report = useQuery({
    queryKey: ['management', 'organization-sales-report', fromUtc, toUtc],
    queryFn: () => {
      if (!fromUtc || !toUtc) throw new Error('Choose a valid reporting window.');
      return managementAnalyticsService.sales(fromUtc, toUtc);
    },
    enabled: appliedRangeIsValid,
    staleTime: 30_000,
  });

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draftIsValid) return;
    setAppliedRange(draftRange);
  }

  function refreshReport() {
    void report.refetch();
  }

  const data = report.data;

  return (
    <div className="feature-page management-reports-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />ORGANIZATION INSIGHTS</div>
          <h1>Reports</h1>
          <p>Realized sales and payment performance across every Management-enabled branch.</p>
        </div>
        <button className="subtle-action" type="button" onClick={refreshReport} disabled={!data || report.isFetching}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh report
        </button>
      </div>

      <section className="feature-panel report-window-panel">
        <div className="feature-panel-heading">
          <div>
            <h2>Reporting window</h2>
            <p>Choose your local time. The API receives an explicit UTC window shared by all branches.</p>
          </div>
          <span className="status-pill">UTC aggregation</span>
        </div>
        <form className="form-grid management-report-filters" onSubmit={applyRange}>
          <label>
            From (your local time)
            <input
              type="datetime-local"
              value={draftRange.from}
              onChange={(event) => setDraftRange((current) => ({ ...current, from: event.target.value }))}
              required
            />
          </label>
          <label>
            To (exclusive, your local time)
            <input
              type="datetime-local"
              value={draftRange.to}
              onChange={(event) => setDraftRange((current) => ({ ...current, to: event.target.value }))}
              required
            />
          </label>
          <div className="action-row">
            <button className="subtle-action" type="submit" disabled={!draftIsValid || report.isFetching}>
              Apply window
            </button>
          </div>
        </form>
        {!draftIsValid && (
          <p className="error-text" role="alert">
            Choose a valid range. The end must be later than the start and the window cannot exceed 366 days.
          </p>
        )}
        {data && (
          <p className="muted-copy">
            Showing {formatLocalTimestamp(data.fromUtc)} to {formatLocalTimestamp(data.toUtc)}.
            The end timestamp is exclusive.
          </p>
        )}
      </section>

      {report.isLoading && (
        <div className="metric-grid" aria-busy="true" aria-label="Loading Management sales report">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="metric-card report-skeleton" key={index}><span /><strong /><small /></div>
          ))}
        </div>
      )}
      {report.isError && <div className="error-state" role="alert">{apiErrorMessage(report.error)}</div>}

      {data && (
        <>
          <div className="metric-grid management-report-metrics">
            <MetricCard
              label="Realized orders"
              value={data.orderCount.toLocaleString()}
              detail={data.branchCount + ' Management-enabled branches, ' + data.activeBranchCount + ' active'}
              icon={<ReceiptText size={17} />}
            />
            <MetricCard
              label="Order value"
              value={formatTotals(data.orderValueByCurrency)}
              detail="Non-cancelled orders with no discount or an approved discount"
              icon={<BarChart3 size={17} />}
            />
            <MetricCard
              label="Captured payments"
              value={formatTotals(data.capturedPaymentsByCurrency)}
              detail="Successful captures, including payments later refunded"
              icon={<CreditCard size={17} />}
            />
            <MetricCard
              label="Refunded payments"
              value={formatTotals(data.refundedPaymentsByCurrency)}
              detail="Refunds completed during the selected window"
              icon={<RefreshCw size={17} />}
            />
            <MetricCard
              label="Cancelled orders"
              value={formatTotals(data.cancelledOrdersByCurrency)}
              detail="Orders cancelled during the selected window"
              icon={<ReceiptText size={17} />}
            />
          </div>

          <section className="feature-panel">
            <div className="feature-panel-heading">
              <div>
                <h2>Branch performance</h2>
                <p>Each branch is shown separately, with values grouped by currency.</p>
              </div>
              <span className="status-pill"><Building2 size={13} aria-hidden="true" /> {data.branches.length} branches</span>
            </div>
            {data.branches.length === 0 ? (
              <div className="empty-state" role="status">
                No branches currently have an enabled Management entitlement.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table management-report-table">
                  <thead>
                    <tr>
                      <th>Branch</th>
                      <th>Status</th>
                      <th>Orders</th>
                      <th>Realized value</th>
                      <th>Captured</th>
                      <th>Refunded</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.branches.map((branch) => <BranchRow branch={branch} key={branch.branchId} />)}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading">
              <div>
                <h2>Sales by channel</h2>
                <p>Realized order value grouped by service channel and currency.</p>
              </div>
            </div>
            {data.salesByChannel.length === 0 ? (
              <div className="empty-state">No eligible channel sales in this window.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table management-report-table">
                  <thead><tr><th>Channel</th><th>Currency</th><th>Orders</th><th>Realized value</th></tr></thead>
                  <tbody>{data.salesByChannel.map((item, index) => (
                    <tr key={item.channel + item.currencyCode + index}>
                      <td>{formatLabel(item.channel)}</td>
                      <td>{item.currencyCode}</td>
                      <td>{item.orderCount}</td>
                      <td>{formatAmount(item.orderValue, item.currencyCode)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading">
              <div>
                <h2>Daily sales trend</h2>
                <p>UTC calendar date and currency-specific realized totals.</p>
              </div>
            </div>
            {data.dailySales.length === 0 ? (
              <div className="empty-state">No daily sales activity in this window.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table management-report-table">
                  <thead><tr><th>UTC date</th><th>Currency</th><th>Orders</th><th>Order value</th></tr></thead>
                  <tbody>{data.dailySales.map((item, index) => (
                    <tr key={item.utcDate + item.currencyCode + index}>
                      <td>{item.utcDate}</td>
                      <td>{item.currencyCode}</td>
                      <td>{item.orderCount}</td>
                      <td>{formatAmount(item.orderValue, item.currencyCode)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h2>Busiest and quietest business hours</h2><p>Branch-local clock hours and separate currency totals. Rankings are calculated per branch and currency for the selected reporting window.</p></div></div>
            {data.hourlySales.length === 0 ? <div className="empty-state">No hourly sales activity is available for this window.</div> : (
              <div className="table-wrap"><table className="data-table management-report-table">
                <thead><tr><th>Branch</th><th>Local time</th><th>Currency</th><th>Orders</th><th>Order value</th><th>Activity</th></tr></thead>
                <tbody>{data.hourlySales.map((item: ManagementSalesHour) => <tr key={item.branchId+'-'+item.localHour+'-'+item.currencyCode}>
                  <td><b>{item.branchName}</b><small className="table-secondary">{item.branchCode} · {item.timeZoneId}</small></td>
                  <td>{formatHour(item.localHour)}</td><td>{item.currencyCode}</td><td>{item.orderCount}</td>
                  <td>{formatAmount(item.orderValue,item.currencyCode)}</td><td>{item.isPeakHour?'Busiest':item.isQuietHour?'Quietest':item.orderCount===0?'No orders':'Normal'}</td>
                </tr>)}</tbody>
              </table></div>
            )}
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading">
              <div>
                <h2>Top products</h2>
                <p>Top 10 by net pre-tax line subtotal within each currency; quantities retain their measurement unit.</p>
              </div>
            </div>
            {data.topProducts.length === 0 ? (
              <div className="empty-state">No eligible product sales in this window.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table management-report-table">
                  <thead><tr><th>Product</th><th>Units sold</th><th>Orders</th><th>Currency</th><th>Net line subtotal</th></tr></thead>
                  <tbody>{data.topProducts.map((item) => (
                    <tr key={item.productId + item.currencyCode}>
                      <td><b>{item.productName}</b></td>
                      <td>{item.unitsSold.toLocaleString()} {item.unitCode}</td>
                      <td>{item.orderCount}</td>
                      <td>{item.currencyCode}</td>
                      <td>{formatAmount(item.netLineSubtotal, item.currencyCode)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading">
              <div>
                <h2>Captured payments by method</h2>
                <p>Gross captured amounts grouped by payment method and currency, including payments refunded later.</p>
              </div>
            </div>
            {data.capturedPaymentsByMethod.length === 0 ? (
              <div className="empty-state">No captured payments in this window.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table management-report-table">
                  <thead><tr><th>Method</th><th>Currency</th><th>Transactions</th><th>Gross captured</th></tr></thead>
                  <tbody>{data.capturedPaymentsByMethod.map((item, index) => (
                    <tr key={item.method + item.currencyCode + index}>
                      <td>{formatLabel(item.method)}</td>
                      <td>{item.currencyCode}</td>
                      <td>{item.count}</td>
                      <td>{formatAmount(item.amount, item.currencyCode)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          <p className="muted-copy management-report-footnote">
            Realized sales exclude cancelled orders and discount requests that are pending or rejected. Cancellation totals use the cancellation timestamp; gross captures and refunds use their respective payment-event timestamps.
            Currency totals are never combined. Branch comparison uses each Management-enabled branch; daily trend is grouped by UTC date for a consistent organization-wide window.
            Product values are net pre-tax line subtotals after discounts allocated to order lines.
          </p>
        </>
      )}
    </div>
  );
}
