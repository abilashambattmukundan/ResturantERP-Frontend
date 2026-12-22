import { describe, expect, it } from 'vitest';
import type { OperationsDiscountReport, OperationsSalesReport, OperationsWasteReport } from './operations-api';
import { buildDiscountReportCsv, buildSalesReportCsv, buildWasteReportCsv } from './operations-report-export';

describe('Operations report CSV exports', () => {
  it('exports sales totals without combining currencies or measurement units', () => {
    const report: OperationsSalesReport = {
      branchId: 'branch-1',
      fromDate: '2026-12-01',
      toDate: '2026-12-22',
      timeZoneId: 'Asia/Kolkata',
      orderCount: 2,
      unitsSoldByUnit: [
        { unitCode: 'EA', unitDimension: 'Count', quantity: 4 },
        { unitCode: 'KG', unitDimension: 'Mass', quantity: 1.5 },
      ],
      orderValueByCurrency: [{ currencyCode: 'INR', count: 2, amount: 450 }],
      cancelledOrdersByCurrency: [{ currencyCode: 'INR', count: 1, amount: 80 }],
      salesByChannel: [{ channel: 'DineIn', currencyCode: 'INR', orderCount: 2, orderValue: 450 }],
      capturedPaymentsByCurrency: [{ currencyCode: 'USD', count: 1, amount: 20 }],
      refundedPaymentsByCurrency: [{ currencyCode: 'INR', count: 1, amount: 15 }],
      peakHours: [{ hourOfDay: 19, orderCount: 2 }],
      dailySales: [{ localDate: '2026-12-22', currencyCode: 'INR', orderCount: 2, orderValue: 450 }],
      topProducts: [{
        productId: 'product-1',
        productName: 'Burger, Deluxe',
        unitCode: 'EA',
        currencyCode: 'INR',
        unitsSold: 2,
        lineRevenue: 300,
        orderCount: 2,
      }],
    };

    const csv = buildSalesReportCsv(report);
    expect(csv).toContain('"Orders included in sales report (no discount or approved/automatic discount)","2"');
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"EA","Count","4"');
    expect(csv).toContain('"KG","Mass","1.5"');
    expect(csv).toContain('"USD","1","20"');
    expect(csv).toContain('"Requests later cancelled","INR","1","80"');
    expect(csv).toContain('"Sales channel","DineIn","INR","2","450"');
    expect(csv).toContain('"Completed refunds","INR","1","15"');
    expect(csv).toContain('"Burger, Deluxe"');
    expect(csv).toContain('\r\n');
  });

  it('exports discount outcomes and net sales with legacy timestamp/savings flags', () => {
    const report: OperationsDiscountReport = {
      branchId: 'branch-1',
      fromDate: '2026-12-01',
      toDate: '2026-12-22',
      timeZoneId: 'Asia/Kolkata',
      discountedOrderCount: 2,
      byPolicyChannelAndStatus: [
        {
          discountPolicyId: 'policy-1',
          discountPolicyName: 'Happy Hour',
          channel: 'DineIn',
          currencyCode: 'INR',
          approvalStatus: 'Approved',
          discountedOrderCount: 1,
          policyDiscountAmount: 10,
          customerSavingsAmount: 11,
          ordersWithUnknownSavings: 0,
          knownPreDiscountOrderValue: 110,
          netOrderValue: 99,
          cancelledOrderCount: 0,
          estimatedRequestTimestampCount: 0,
        },
        {
          discountPolicyId: 'policy-2',
          discountPolicyName: '=Legacy policy',
          channel: 'Takeaway',
          currencyCode: 'INR',
          approvalStatus: 'Rejected',
          discountedOrderCount: 1,
          policyDiscountAmount: 20,
          customerSavingsAmount: 0,
          ordersWithUnknownSavings: 0,
          knownPreDiscountOrderValue: 0,
          netOrderValue: 0,
          cancelledOrderCount: 0,
          estimatedRequestTimestampCount: 1,
        },
      ],
    };

    const csv = buildDiscountReportCsv(report);
    expect(csv).toContain('"Happy Hour","DineIn","INR","Approved","1","10","11","110","99"');
    expect(csv).toContain("\"'=Legacy policy\",\"Takeaway\",\"INR\",\"Rejected\"");
    expect(csv).toContain('"1","20","0","0","0","0","0","1"');
  });
  it('exports waste costs by currency and neutralizes spreadsheet formulas', () => {
    const report: OperationsWasteReport = {
      branchId: 'branch-1',
      fromDate: '2026-12-01',
      toDate: '2026-12-22',
      timeZoneId: 'Asia/Kolkata',
      wasteRecordCount: 1,
      wasteLineCount: 2,
      estimatedCostByCurrency: [
        { currencyCode: 'INR', count: 1, amount: 10 },
        { currencyCode: 'USD', count: 1, amount: 2 },
      ],
      byCategory: [{
        category: 'preparation',
        currencyCode: 'INR',
        recordCount: 1,
        lineCount: 1,
        estimatedCost: 10,
      }],
      mostWastedProducts: [{
        productId: 'product-1',
        productName: '=HYPERLINK("https://invalid.example","food")',
        unitCode: 'KG',
        currencyCode: 'INR',
        wastedQuantity: 1,
        estimatedCost: 10,
      }],
      dailyTrend: [{
        localDate: '2026-12-22',
        currencyCode: 'INR',
        recordCount: 1,
        estimatedCost: 10,
      }],
    };

    const csv = buildWasteReportCsv(report);
    expect(csv).toContain('"INR","1","10"');
    expect(csv).toContain('"USD","1","2"');
    expect(csv).toContain("'=HYPERLINK(");
  });
});
