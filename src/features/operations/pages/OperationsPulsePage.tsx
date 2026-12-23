import { useState } from 'react';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { useQuery } from '@tanstack/react-query';
import { operationsShiftsService } from '../services/operations-shifts-api';
import { operationsAnalyticsService } from '../services/operations-api';
import {
  buildDiscountReportCsv,
  buildSalesReportCsv,
  buildWasteReportCsv,
  downloadOperationsReportCsv,
} from '../services/operations-report-export';
import { apiErrorMessage } from '../../../lib/api';
import { useOperationsPulse } from '../hooks/use-operations-pulse';

function formatMoney(amount: number, currencyCode: string): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currencyCode }).format(amount);
  } catch {
    return currencyCode + ' ' + amount.toFixed(2);
  }
}

function hourLabel(hour: number): string {
  return String(hour).padStart(2, '0') + ':00';
}

export function OperationsPulsePage() {
  const branchId = useCurrentBranchId();
  const pulse = useOperationsPulse(branchId);
  const [toDate, setToDate] = useState('');
  const [fromDate, setFromDate] = useState('');
  const rangeValid = !fromDate || !toDate || fromDate <= toDate;

  const summary = useQuery({
    queryKey: ['operations', 'pulse-summary', branchId],
    queryFn: () => operationsShiftsService.pulse(branchId),
    enabled: Boolean(branchId),
  });
  const sales = useQuery({
    queryKey: ['operations', 'analytics-sales', branchId, fromDate, toDate],
    queryFn: () => operationsAnalyticsService.sales(branchId!, {
      fromDate: fromDate || undefined, toDate: toDate || undefined,
    }),
    enabled: Boolean(branchId && rangeValid),
  });
  const waste = useQuery({
    queryKey: ['operations', 'analytics-waste', branchId, fromDate, toDate],
    queryFn: () => operationsAnalyticsService.waste(branchId!, {
      fromDate: fromDate || undefined, toDate: toDate || undefined,
    }),
    enabled: Boolean(branchId && rangeValid),
  });
  const discounts = useQuery({
    queryKey: ['operations', 'analytics-discounts', branchId, fromDate, toDate],
    queryFn: () => operationsAnalyticsService.discounts(branchId!, {
      fromDate: fromDate || undefined, toDate: toDate || undefined,
    }),
    enabled: Boolean(branchId && rangeValid),
  });

  const data = pulse.data;
  const openPurchaseOrders = data?.purchaseOrders.filter(item => !['received', 'cancelled', 'closed'].includes(item.status.toLowerCase())) ?? [];
  const openInvoices = data?.invoices.filter(item => item.outstandingAmount > 0) ?? [];
  const unmatchedStock = data?.inventory.filter(item => item.onHand <= 0) ?? [];
  const unbalancedJournals = data?.journals.filter(item => Math.abs(item.totalDebits - item.totalCredits) > 0.01) ?? [];
  const peakHours = sales.data?.peakHours ?? [];
  const peakMaximum = Math.max(1, ...peakHours.map(item => item.orderCount));
  const busiestHour = peakHours.length
    ? peakHours.reduce((best, current) => current.orderCount > best.orderCount ? current : best)
    : undefined;
  const activeHours = peakHours.filter(item => item.orderCount > 0);
  const quietestHour = activeHours.length
    ? activeHours.reduce((quietest, current) => current.orderCount < quietest.orderCount ? current : quietest)
    : undefined;
  const hasSalesActivity = (sales.data?.orderCount ?? 0) > 0;
  const discountOutcomes = discounts.data?.byPolicyChannelAndStatus ?? [];
  const discountCountForStatus = (status: string) => discountOutcomes
    .filter(item => item.approvalStatus === status)
    .reduce((sum, item) => sum + item.discountedOrderCount, 0);
  const estimatedDiscountRequestDates = discountOutcomes
    .reduce((sum, item) => sum + item.estimatedRequestTimestampCount, 0);

  if (!branchId) return <div className="feature-page"><h1>Operations pulse</h1><div className="notice">Select an Operations-enabled branch to load live metrics.</div></div>;

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>BRANCH CONTROL</div><h1>Operations pulse</h1><p>Live inventory, purchasing, supplier liabilities and ledger health from branch APIs.</p></div><button className="subtle-action" onClick={() => void pulse.refetch()}>Refresh data</button></div>
    {pulse.isLoading && <div className="empty-state">Loading live branch operations…</div>}
    {pulse.isError && <div className="error-state">{apiErrorMessage(pulse.error)}</div>}
    {summary.isError && <div className="notice">Live service and shift summary is unavailable: {apiErrorMessage(summary.error)}</div>}
    {summary.data && <div className="metric-grid">
      <article className="metric-card"><div className="metric-top"><span>Orders today</span></div><strong>{summary.data.ordersCreated}</strong><small>Orders created on the UTC business date</small></article>
      <article className="metric-card"><div className="metric-top"><span>Kitchen workload</span></div><strong>{summary.data.queuedKitchenTickets + summary.data.preparingKitchenTickets + summary.data.readyKitchenTickets}</strong><small>{summary.data.queuedKitchenTickets} queued · {summary.data.preparingKitchenTickets} preparing · {summary.data.readyKitchenTickets} ready</small></article>
      <article className="metric-card"><div className="metric-top"><span>Open cashier sessions</span></div><strong>{summary.data.openCashierSessions}</strong><small>Register sessions not yet closed</small></article>
      <article className="metric-card"><div className="metric-top"><span>Operational shifts</span></div><strong>{summary.data.activeShifts + summary.data.scheduledShifts}</strong><small>{summary.data.activeShifts} active · {summary.data.scheduledShifts} scheduled</small></article>
      <article className="metric-card span-two"><div className="metric-top"><span>Captured sales today</span></div><strong>{summary.data.capturedSalesByCurrency.length ? summary.data.capturedSalesByCurrency.map(item => item.currencyCode + ' ' + item.capturedAmount.toFixed(2)).join(' · ') : '—'}</strong><small>Totals are kept separate by currency</small></article>
    </div>}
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

    <section className="feature-panel">
      <div className="feature-panel-heading">
        <div><h2>Sales and food trends</h2><p>Order demand, captured payments, peak hours and top-selling products in the branch time zone.</p></div>
        <div className="action-row">
          <span className="status-pill">{sales.data?.timeZoneId ?? 'Branch time zone'}</span>
          <button
            className="subtle-action"
            type="button"
            disabled={!sales.data}
            onClick={() => sales.data && downloadOperationsReportCsv(
              buildSalesReportCsv(sales.data),
              'operations-sales-' + sales.data.fromDate + '-to-' + sales.data.toDate + '.csv',
            )}
          >Export sales CSV</button>
        </div>
      </div>
      <div className="form-grid">
        <label>From date<input type="date" value={fromDate} max={toDate || undefined} onChange={event => setFromDate(event.target.value)} /></label>
        <label>To date<input type="date" value={toDate} min={fromDate || undefined} onChange={event => setToDate(event.target.value)} /></label>
        <div className="action-row"><button className="subtle-action" type="button" disabled={sales.isFetching || waste.isFetching || discounts.isFetching || !rangeValid} onClick={() => { void sales.refetch(); void waste.refetch(); void discounts.refetch(); }}>Refresh reports</button></div>
      </div>
      <p className="muted-copy">Report period: {sales.data?.fromDate ?? 'Branch-local default'} — {sales.data?.toDate ?? 'Branch-local today'}.</p>
      {!rangeValid && <p className="error-text" role="alert">Choose a valid date range. The start date must not be later than the end date.</p>}
      {sales.isLoading && <div className="empty-state">Loading sales analytics…</div>}
      {sales.isError && <div className="error-state">{apiErrorMessage(sales.error)}</div>}
      {sales.data && <>
        <div className="metric-grid">
          <article className="metric-card"><div className="metric-top"><span>Sales-eligible orders</span></div><strong>{sales.data.orderCount}</strong><small>Non-cancelled orders with no discount or an approved/automatic discount</small></article>
          <article className="metric-card"><div className="metric-top"><span>Units sold</span></div><strong>{sales.data.unitsSoldByUnit.length ? sales.data.unitsSoldByUnit.map(item => item.quantity.toLocaleString() + ' ' + item.unitCode).join(' · ') : '—'}</strong><small>Quantities grouped by compatible measurement unit</small></article>
          <article className="metric-card span-two"><div className="metric-top"><span>Order value</span></div><strong>{sales.data.orderValueByCurrency.length ? sales.data.orderValueByCurrency.map(item => formatMoney(item.amount, item.currencyCode)).join(' · ') : '—'}</strong><small>No discount or approved/automatic discount; pending/rejected requests are excluded</small></article>
          <article className="metric-card span-two"><div className="metric-top"><span>Cancelled orders</span></div><strong>{sales.data.cancelledOrdersByCurrency.length ? sales.data.cancelledOrdersByCurrency.map(item => item.count + ' · ' + formatMoney(item.amount, item.currencyCode)).join(' · ') : '—'}</strong><small>Orders cancelled during the selected period, grouped by cancellation date</small></article>
          <article className="metric-card span-two"><div className="metric-top"><span>Gross captures</span></div><strong>{sales.data.capturedPaymentsByCurrency.length ? sales.data.capturedPaymentsByCurrency.map(item => formatMoney(item.amount, item.currencyCode)).join(' · ') : '—'}</strong><small>Successful captures, including payments refunded later; grouped by capture date</small></article>
          <article className="metric-card span-two"><div className="metric-top"><span>Refunds processed</span></div><strong>{sales.data.refundedPaymentsByCurrency.length ? sales.data.refundedPaymentsByCurrency.map(item => formatMoney(item.amount, item.currencyCode)).join(' · ') : '—'}</strong><small>Completed refunds grouped by refund-processing date</small></article>
          <article className="metric-card"><div className="metric-top"><span>Busiest hour</span></div><strong>{hasSalesActivity && busiestHour ? hourLabel(busiestHour.hourOfDay) : '—'}</strong><small>{hasSalesActivity && busiestHour ? busiestHour.orderCount + ' orders' : 'No sales activity in this period'}</small></article>
          <article className="metric-card"><div className="metric-top"><span>Quietest hour</span></div><strong>{hasSalesActivity && quietestHour ? hourLabel(quietestHour.hourOfDay) : '—'}</strong><small>{hasSalesActivity && quietestHour ? quietestHour.orderCount + ' orders' : 'No sales activity in this period'}</small></article>
        </div>
        <div className="feature-columns">
          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h3>Peak order hours</h3><p>Order count by local branch hour (24-hour clock).</p></div></div>
            <div className="table-wrap"><table className="data-table"><thead><tr><th>Hour</th><th>Demand</th><th>Orders</th></tr></thead><tbody>
              {peakHours.map(hour => <tr key={hour.hourOfDay}><td>{hourLabel(hour.hourOfDay)}</td><td><progress max={peakMaximum} value={hour.orderCount} aria-label={hourLabel(hour.hourOfDay) + ' order count'} /></td><td>{hour.orderCount}</td></tr>)}
            </tbody></table></div>
          </section>
          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h3>Top ordered products</h3><p>Top 10 by pre-tax order-line subtotal before any order-level discount, within each currency; quantities retain their measurement units.</p></div></div>
            {sales.data.topProducts.length === 0 ? <div className="empty-state">No non-cancelled product sales in this period.</div> :
              <div className="table-wrap"><table className="data-table"><thead><tr><th>Product</th><th>Units</th><th>Order lines</th><th>Pre-tax line subtotal before order discount</th></tr></thead><tbody>
                {sales.data.topProducts.map(item => <tr key={item.productId + item.currencyCode}><td>{item.productName}</td><td>{item.unitsSold} {item.unitCode}</td><td>{item.orderCount}</td><td>{formatMoney(item.lineRevenue, item.currencyCode)}</td></tr>)}
              </tbody></table></div>}
          </section>
        </div>
        <section className="feature-panel">
          <div className="feature-panel-heading"><div><h3>Sales by channel</h3><p>Non-cancelled order value by channel and currency.</p></div></div>
          {sales.data.salesByChannel.length === 0 ? <div className="empty-state">No channel sales in this date range.</div> :
            <div className="table-wrap"><table className="data-table"><thead><tr><th>Channel</th><th>Currency</th><th>Orders</th><th>Order value</th></tr></thead><tbody>
              {sales.data.salesByChannel.map(item => <tr key={item.channel + item.currencyCode}><td>{formatLabel(item.channel)}</td><td>{item.currencyCode}</td><td>{item.orderCount}</td><td>{formatMoney(item.orderValue, item.currencyCode)}</td></tr>)}
            </tbody></table></div>}
        </section>
        <section className="feature-panel">
          <div className="feature-panel-heading"><div><h3>Daily sales trend</h3><p>Local business date and currency-specific order value.</p></div></div>
          {sales.data.dailySales.length === 0 ? <div className="empty-state">No sales in this date range.</div> :
            <div className="table-wrap"><table className="data-table"><thead><tr><th>Local date</th><th>Currency</th><th>Orders</th><th>Order value</th></tr></thead><tbody>
              {sales.data.dailySales.map((item, index) => <tr key={item.localDate + item.currencyCode + index}><td>{item.localDate}</td><td>{item.currencyCode}</td><td>{item.orderCount}</td><td>{formatMoney(item.orderValue, item.currencyCode)}</td></tr>)}
            </tbody></table></div>}
        </section>
      </>}
    </section>

    <section className="feature-panel">
      <div className="feature-panel-heading">
        <div><h2>Discount performance</h2><p>Discount requests made during the selected period, grouped by approval outcome, policy, channel and currency.</p></div>
        <button
          className="subtle-action"
          type="button"
          disabled={!discounts.data}
          onClick={() => discounts.data && downloadOperationsReportCsv(
            buildDiscountReportCsv(discounts.data),
            'operations-discounts-' + discounts.data.fromDate + '-to-' + discounts.data.toDate + '.csv',
          )}
        >Export discounts CSV</button>
      </div>
      {discounts.isLoading && <div className="empty-state">Loading discount performance…</div>}
      {discounts.isError && <div className="error-state">{apiErrorMessage(discounts.error)}</div>}
      {discounts.data && <>
        <div className="metric-grid">
          <article className="metric-card"><div className="metric-top"><span>Discount requests</span></div><strong>{discounts.data.discountedOrderCount}</strong><small>Discounted orders requested in the selected period</small></article>
          <article className="metric-card"><div className="metric-top"><span>Approved / automatic</span></div><strong>{discountCountForStatus('Approved') + discountCountForStatus('NotRequired')}</strong><small>Approved by a manager or did not require approval</small></article>
          <article className="metric-card"><div className="metric-top"><span>Pending approval</span></div><strong>{discountCountForStatus('Pending')}</strong><small>Awaiting manager decision</small></article>
          <article className="metric-card"><div className="metric-top"><span>Rejected</span></div><strong>{discountCountForStatus('Rejected')}</strong><small>Discount requests denied</small></article>
        </div>
        {discountOutcomes.length === 0 ? <div className="empty-state">No discount requests in this date range.</div> :
          <div className="table-wrap"><table className="data-table"><thead><tr>
            <th>Policy</th><th>Channel</th><th>Currency</th><th>Outcome</th><th>Orders</th>
            <th>Requested discount amount</th><th>Realized customer savings</th><th>Known pre-discount payable (incl. tax)</th>
            <th>Discounted payable total (incl. tax)</th><th>Requests later cancelled</th><th>Unknown savings</th><th>Estimated request dates</th>
          </tr></thead><tbody>
            {discountOutcomes.map((item, index) => <tr key={(item.discountPolicyId ?? 'policy') + item.channel + item.currencyCode + item.approvalStatus + index}>
              <td>{item.discountPolicyName ?? 'Unnamed policy'}</td>
              <td>{formatLabel(item.channel)}</td>
              <td>{item.currencyCode}</td>
              <td>{formatLabel(item.approvalStatus)}</td>
              <td>{item.discountedOrderCount}</td>
              <td>{formatMoney(item.policyDiscountAmount, item.currencyCode)}</td>
              <td>{formatMoney(item.customerSavingsAmount, item.currencyCode)}</td>
              <td>{formatMoney(item.knownPreDiscountOrderValue, item.currencyCode)}</td>
              <td>{formatMoney(item.netOrderValue, item.currencyCode)}</td>
              <td>{item.cancelledOrderCount}</td>
              <td>{item.ordersWithUnknownSavings}</td>
              <td>{item.estimatedRequestTimestampCount}</td>
            </tr>)}
          </tbody></table></div>}
        <p className="muted-copy">
          Policy discount amounts use the policy's discountable base; customer savings measure the actual reduction in payable total, including any tax reduction. Pending and rejected requests are excluded from realized savings and net order value. Historical request dates backfilled from order creation are estimates ({estimatedDiscountRequestDates} rows in this period). Legacy customer savings that were never stored are not reconstructed and are reported as unknown.
        </p>
      </>}
    </section>

    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Food waste analytics</h2><p>Posted waste records valued using the original stock batch unit cost. Results remain separated by currency.</p></div>
        <button
          className="subtle-action"
          type="button"
          disabled={!waste.data}
          onClick={() => waste.data && downloadOperationsReportCsv(
            buildWasteReportCsv(waste.data),
            'operations-waste-' + waste.data.fromDate + '-to-' + waste.data.toDate + '.csv',
          )}
        >Export waste CSV</button>
      </div>
      {waste.isLoading && <div className="empty-state">Loading waste analytics…</div>}
      {waste.isError && <div className="error-state">{apiErrorMessage(waste.error)}</div>}
      {waste.data && <>
        <div className="metric-grid">
          <article className="metric-card"><div className="metric-top"><span>Waste records</span></div><strong>{waste.data.wasteRecordCount}</strong><small>Posted records in the selected period</small></article>
          <article className="metric-card"><div className="metric-top"><span>Waste lines</span></div><strong>{waste.data.wasteLineCount}</strong><small>Batch-level waste entries</small></article>
          <article className="metric-card span-two"><div className="metric-top"><span>Estimated waste cost</span></div><strong>{waste.data.estimatedCostByCurrency.length ? waste.data.estimatedCostByCurrency.map(item => formatMoney(item.amount, item.currencyCode)).join(' · ') : '—'}</strong><small>Quantity multiplied by original batch unit cost</small></article>
        </div>
        <div className="feature-columns">
          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h3>Waste by category</h3><p>Category counts and estimated cost.</p></div></div>
            {waste.data.byCategory.length === 0 ? <div className="empty-state">No posted waste records in this period.</div> :
              <div className="table-wrap"><table className="data-table"><thead><tr><th>Category</th><th>Currency</th><th>Records</th><th>Lines</th><th>Estimated cost</th></tr></thead><tbody>
                {waste.data.byCategory.map((item, index) => <tr key={item.category + item.currencyCode + index}><td>{formatLabel(item.category)}</td><td>{item.currencyCode}</td><td>{item.recordCount}</td><td>{item.lineCount}</td><td>{formatMoney(item.estimatedCost, item.currencyCode)}</td></tr>)}
              </tbody></table></div>}
          </section>
          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h3>Most wasted products</h3><p>Top 10 by estimated batch cost within each currency; quantities retain their stock units.</p></div></div>
            {waste.data.mostWastedProducts.length === 0 ? <div className="empty-state">No waste product data in this period.</div> :
              <div className="table-wrap"><table className="data-table"><thead><tr><th>Product</th><th>Wasted</th><th>Currency</th><th>Estimated cost</th></tr></thead><tbody>
                {waste.data.mostWastedProducts.map(item => <tr key={item.productId + item.unitCode + item.currencyCode}><td>{item.productName}</td><td>{item.wastedQuantity} {item.unitCode}</td><td>{item.currencyCode}</td><td>{formatMoney(item.estimatedCost, item.currencyCode)}</td></tr>)}
              </tbody></table></div>}
          </section>
        </div>
        <section className="feature-panel">
          <div className="feature-panel-heading"><div><h3>Daily waste trend</h3><p>Waste costs grouped by local business date and currency.</p></div></div>
          {waste.data.dailyTrend.length === 0 ? <div className="empty-state">No waste trend data in this period.</div> :
            <div className="table-wrap"><table className="data-table"><thead><tr><th>Local date</th><th>Currency</th><th>Records</th><th>Estimated cost</th></tr></thead><tbody>
              {waste.data.dailyTrend.map((item, index) => <tr key={item.localDate + item.currencyCode + index}><td>{item.localDate}</td><td>{item.currencyCode}</td><td>{item.recordCount}</td><td>{formatMoney(item.estimatedCost, item.currencyCode)}</td></tr>)}
            </tbody></table></div>}
        </section>
      </>}
    </section>

    {sales.data && <p className="muted-copy">Reports use {sales.data.timeZoneId} for date and hour grouping. Order value excludes cancelled orders and pending/rejected discount requests; cancellations are reported separately by cancellation date; gross captures are grouped by capture date, while completed refunds are grouped by refund-processing date and shown separately rather than subtracted across mismatched periods. Waste cost is an estimate based on recorded batch unit costs.</p>}
  </div>;
}

function formatLabel(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ');
}
