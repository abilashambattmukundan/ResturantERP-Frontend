import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { bankReconciliationService, inventoryService, operationsAnalyticsService, paymentSettlementService } from './operations-api';
vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
describe('operations API service', () => {
  beforeEach(() => vi.clearAllMocks());
  it('loads inventory balances for the selected branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await inventoryService.balances('branch-1');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/inventory/balances');
  });

  it('imports bank statements and matches provider settlement batches', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never);
    await bankReconciliationService.importStatement('branch-1', { statementId: 'statement-1' });
    await bankReconciliationService.matchSettlement('branch-1', { bankStatementLineId: 'line-1', paymentSettlementBatchId: 'batch-1' });
    expect(api.post).toHaveBeenNthCalledWith(1, '/branches/branch-1/accounting/bank-statements/import', { statementId: 'statement-1' });
    expect(api.post).toHaveBeenNthCalledWith(2, '/branches/branch-1/accounting/bank-reconciliation/matches', { bankStatementLineId: 'line-1', paymentSettlementBatchId: 'batch-1' });
  });

  it('loads sales and waste analytics for the selected branch and date range', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: {} } as never);
    const filters = { fromDate: '2026-12-01', toDate: '2026-12-22' };
    await operationsAnalyticsService.sales('branch-1', filters);
    await operationsAnalyticsService.waste('branch-1', filters);
    expect(api.get).toHaveBeenNthCalledWith(
      1, '/branches/branch-1/operations/reports/sales', { params: filters },
    );
    expect(api.get).toHaveBeenNthCalledWith(
      2, '/branches/branch-1/operations/reports/waste', { params: filters },
    );
  });

  it('loads discount performance for the selected branch and date range', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: {} } as never);
    const filters = { fromDate: '2026-12-01', toDate: '2026-12-22' };
    await operationsAnalyticsService.discounts('branch-1', filters);
    expect(api.get).toHaveBeenCalledWith(
      '/branches/branch-1/operations/reports/discounts', { params: filters },
    );
  });

  it('imports a Razorpay settlement through the branch accounting API', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never);
    const body = { idempotencyKey: 'settlement-1', providerSettlementId: 'set_1', lines: [] };
    await paymentSettlementService.importRazorpay('branch-1', body);
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/accounting/payment-settlements/razorpay', body);
  });
});