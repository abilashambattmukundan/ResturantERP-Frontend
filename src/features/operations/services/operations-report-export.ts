import type { OperationsDiscountReport, OperationsSalesReport, OperationsWasteReport } from './operations-api';

type CsvRow = readonly (string | number | null | undefined)[];

function csvCell(value: CsvRow[number]): string {
  if (value === null || value === undefined) return '""';
  let text = String(value);
  if (typeof value === 'string' && (/^[\t\r\n]/.test(text) || /^[\s]*[=+@\-]/.test(text))) {
    text = "'" + text;
  }
  return '"' + text.replace(/"/g, '""') + '"';
}

function csvDocument(rows: readonly CsvRow[]): string {
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function buildSalesReportCsv(report: OperationsSalesReport): string {
  const rows: CsvRow[] = [
    ['RestaurantERP Operations Sales Report'],
    ['Branch ID', report.branchId],
    ['From date', report.fromDate],
    ['To date', report.toDate],
    ['Branch time zone', report.timeZoneId],
    ['Orders included in sales report (no discount or approved/automatic discount)', report.orderCount],
    [],
    ['Order value by currency', 'Currency', 'Order count', 'Amount'],
    ...report.orderValueByCurrency.map(item => ['Order value', item.currencyCode, item.count, item.amount]),
    [],
    ['Cancelled orders by cancellation date', 'Currency', 'Cancelled order count', 'Cancelled order value'],
    ...report.cancelledOrdersByCurrency.map(item => ['Requests later cancelled', item.currencyCode, item.count, item.amount]),
    [],
    ['Gross captures by capture date', 'Currency', 'Payment count', 'Amount'],
    ...report.capturedPaymentsByCurrency.map(item => ['Gross captures', item.currencyCode, item.count, item.amount]),
    [],
    ['Completed refunds by processing date', 'Currency', 'Refund count', 'Amount'],
    ...report.refundedPaymentsByCurrency.map(item => ['Completed refunds', item.currencyCode, item.count, item.amount]),
    [],
    ['Units sold by measurement unit', 'Unit code', 'Unit dimension', 'Quantity'],
    ...report.unitsSoldByUnit.map(item => ['Units sold', item.unitCode, item.unitDimension, item.quantity]),
    [],
    ['Peak order hours', 'Local hour', 'Order count'],
    ...report.peakHours.map(item => ['Peak hour', String(item.hourOfDay).padStart(2, '0') + ':00', item.orderCount]),
    [],
    ['Top products', 'Product ID', 'Product', 'Unit', 'Currency', 'Units sold', 'Pre-tax line subtotal before order-level discount', 'Orders'],
    ...report.topProducts.map(item => [
      'Product', item.productId, item.productName, item.unitCode, item.currencyCode,
      item.unitsSold, item.lineRevenue, item.orderCount,
    ]),
    [],
    ['Sales by channel', 'Channel', 'Currency', 'Order count', 'Order value'],
    ...report.salesByChannel.map(item => ['Sales channel', item.channel, item.currencyCode, item.orderCount, item.orderValue]),
    [],
    ['Daily sales', 'Local date', 'Currency', 'Order count', 'Order value'],
    ...report.dailySales.map(item => ['Sales', item.localDate, item.currencyCode, item.orderCount, item.orderValue]),
  ];
  return csvDocument(rows);
}

export function buildWasteReportCsv(report: OperationsWasteReport): string {
  const rows: CsvRow[] = [
    ['RestaurantERP Operations Food Waste Report'],
    ['Branch ID', report.branchId],
    ['From date', report.fromDate],
    ['To date', report.toDate],
    ['Branch time zone', report.timeZoneId],
    ['Unique waste records', report.wasteRecordCount],
    ['Waste lines', report.wasteLineCount],
    [],
    ['Estimated waste cost by currency', 'Currency', 'Record count in currency', 'Estimated cost'],
    ...report.estimatedCostByCurrency.map(item => ['Estimated cost', item.currencyCode, item.count, item.amount]),
    [],
    ['Waste by category', 'Category', 'Currency', 'Record count', 'Line count', 'Estimated cost'],
    ...report.byCategory.map(item => [
      'Category', item.category, item.currencyCode, item.recordCount, item.lineCount, item.estimatedCost,
    ]),
    [],
    ['Most wasted products', 'Product ID', 'Product', 'Unit', 'Currency', 'Wasted quantity', 'Estimated cost'],
    ...report.mostWastedProducts.map(item => [
      'Product', item.productId, item.productName, item.unitCode, item.currencyCode,
      item.wastedQuantity, item.estimatedCost,
    ]),
    [],
    ['Daily waste trend', 'Local date', 'Currency', 'Record count', 'Estimated cost'],
    ...report.dailyTrend.map(item => ['Waste', item.localDate, item.currencyCode, item.recordCount, item.estimatedCost]),
  ];
  return csvDocument(rows);
}

export function buildDiscountReportCsv(report: OperationsDiscountReport): string {
  const rows: CsvRow[] = [
    ['RestaurantERP Operations Discount Performance Report'],
    ['Branch ID', report.branchId],
    ['From date', report.fromDate],
    ['To date', report.toDate],
    ['Branch time zone', report.timeZoneId],
    ['Discounted orders', report.discountedOrderCount],
    [],
    [
      'Policy ID', 'Policy name', 'Channel', 'Currency', 'Approval outcome',
      'Discounted orders', 'Requested discount amount', 'Realized customer savings',
      'Known pre-discount payable including tax', 'Discounted payable total including tax', 'Requests later cancelled',
      'Orders with unknown historical savings', 'Estimated request dates',
    ],
    ...report.byPolicyChannelAndStatus.map(item => [
      item.discountPolicyId ?? '',
      item.discountPolicyName ?? 'Unnamed policy',
      item.channel,
      item.currencyCode,
      item.approvalStatus,
      item.discountedOrderCount,
      item.policyDiscountAmount,
      item.customerSavingsAmount,
      item.knownPreDiscountOrderValue,
      item.netOrderValue,
      item.cancelledOrderCount,
      item.ordersWithUnknownSavings,
      item.estimatedRequestTimestampCount,
    ]),
  ];
  return csvDocument(rows);
}

export function downloadOperationsReportCsv(csv: string, filename: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.hidden = true;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
