import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { managementAnalyticsService, managementOperationsService, organizationService } from './management-api';

vi.mock('../../../lib/api', () => ({ api: {
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
} }));

describe('management commercial entitlement API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists app-specific branch roles for a selected membership', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await organizationService.applicationRoles('membership-1');
    expect(api.get).toHaveBeenCalledWith('/subscriptions/users/membership-1/applications/roles');
  });

  it('assigns and revokes a role using the membership, app and branch scope', async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { isActive: true } } as never);
    vi.mocked(api.delete).mockResolvedValue({ data: { isActive: false } } as never);

    await organizationService.assignApplicationBranchRole('membership-1', 'pos', 'branch-2', 'Cashier');
    await organizationService.revokeApplicationBranchRole('membership-1', 'pos', 'branch-2');

    expect(api.put).toHaveBeenCalledWith(
      '/subscriptions/users/membership-1/applications/pos/branches/branch-2/role',
      { role: 'Cashier' },
    );
    expect(api.delete).toHaveBeenCalledWith(
      '/subscriptions/users/membership-1/applications/pos/branches/branch-2/role',
    );
  });

  it('configures and cancels independent application subscriptions', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    vi.mocked(api.put).mockResolvedValue({ data: { isEnabled: true } } as never);
    vi.mocked(api.post).mockResolvedValue({ data: { status: 'cancelled' } } as never);

    await organizationService.applicationSubscriptions();
    await organizationService.applicationBranchEntitlements('pos');
    await organizationService.configureApplicationBranch('pos', 'branch-1', {
      isEnabled: true,
      features: ['order-checkout'],
    });
    await organizationService.cancelApplicationSubscription('pos');
    await organizationService.applicationAccessAuditEvents(25);

    expect(api.get).toHaveBeenNthCalledWith(1, '/subscriptions/applications');
    expect(api.get).toHaveBeenNthCalledWith(2, '/subscriptions/applications/pos/branches');
    expect(api.put).toHaveBeenCalledWith('/subscriptions/applications/pos/branches/branch-1', {
      isEnabled: true,
      features: ['order-checkout'],
    });
    expect(api.post).toHaveBeenCalledWith('/subscriptions/applications/pos/cancel');
    expect(api.get).toHaveBeenNthCalledWith(3, '/subscriptions/audit-events', { params: { take: 25 } });
  });

  it('reads the server-authoritative recurring purchase context', async () => {
    const context = {
      organizationId: 'org-1',
      installationId: 'install-1',
      branchRosterRevision: 4,
      branchRosterHash: 'a'.repeat(64),
      generatedAtUtc: '2026-12-25T10:00:00Z',
      branches: [{ branchId: 'branch-1', name: 'Main', code: 'MAIN', isActive: true }],
      delivery: {
        isAvailable: true,
        lastAcknowledgedRevision: 4,
        pendingMessages: 0,
        isDeadLettered: false,
        isSynchronized: true,
      },
      canPurchase: true,
    };
    vi.mocked(api.get).mockResolvedValue({ data: context } as never);

    await expect(organizationService.recurringPurchaseContext()).resolves.toEqual(context);

    expect(api.get).toHaveBeenCalledWith('/customer/recurring-subscription-purchases/context');
  });

  it('creates and verifies recurring checkout through customer Management routes', async () => {
    const purchase = {
      contract: { id: 'contract-1', providerSubscriptionId: 'sub_123', status: 'created' },
      razorpayPublicKeyId: 'rzp_public',
    };
    const verification = { verified: true, contract: purchase.contract };
    vi.mocked(api.post)
      .mockResolvedValueOnce({ data: purchase } as never)
      .mockResolvedValueOnce({ data: verification } as never);

    await expect(organizationService.createRecurringPurchase({
      authorizationId: 'purchase-attempt-1',
      bundleCode: 'PRO-SUITE',
      branchIds: ['branch-1'],
      branchRosterRevision: 4,
      totalCount: 12,
    })).resolves.toEqual(purchase);

    await expect(organizationService.verifyRecurringCheckout({
      authorizationId: 'callback-attempt-1',
      paymentId: 'pay_123',
      providerSubscriptionId: 'sub_123',
      razorpaySignature: 'a'.repeat(64),
    })).resolves.toEqual(verification);

    expect(api.post).toHaveBeenNthCalledWith(1, '/customer/recurring-subscription-purchases/', {
      authorizationId: 'purchase-attempt-1',
      bundleCode: 'PRO-SUITE',
      branchIds: ['branch-1'],
      branchRosterRevision: 4,
      totalCount: 12,
    });
    expect(api.post).toHaveBeenNthCalledWith(2, '/customer/recurring-subscription-purchases/verify-checkout', {
      authorizationId: 'callback-attempt-1',
      paymentId: 'pay_123',
      providerSubscriptionId: 'sub_123',
      razorpaySignature: 'a'.repeat(64),
    });
  });

  it('creates checkout from the selected server-priced bundle and branch set', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'checkout-1', status: 'creatingOrder' } } as never);

    await organizationService.subscriptionBundles();
    await organizationService.createSubscriptionCheckout({
      bundleCode: 'PRO-SUITE',
      idempotencyKey: 'checkout-attempt-1',
      branchIds: ['branch-1'],
    });
    await organizationService.subscriptionCheckout('checkout-1');

    expect(api.get).toHaveBeenNthCalledWith(1, '/customer/subscription-bundles');
    expect(api.post).toHaveBeenCalledWith('/customer/subscription-checkouts', {
      bundleCode: 'PRO-SUITE',
      idempotencyKey: 'checkout-attempt-1',
      branchIds: ['branch-1'],
    });
    expect(api.get).toHaveBeenNthCalledWith(2, '/customer/subscription-checkouts/checkout-1');
  });
  it('lists recurring contract history and schedules a cycle-end cancellation', async () => {
    const contracts = [{
      id: 'contract-1',
      bundleCode: 'PRO-SUITE',
      status: 'active',
      amountMinor: 299900,
      currencyCode: 'INR',
      totalCount: 12,
      paidCount: 3,
      cancelAtCycleEnd: false,
    }];
    vi.mocked(api.get).mockResolvedValue({ data: contracts } as never);
    vi.mocked(api.post).mockResolvedValue({ data: { ...contracts[0], cancelAtCycleEnd: true } } as never);

    await expect(organizationService.recurringContracts()).resolves.toEqual(contracts);
    await expect(organizationService.cancelRecurringContract('contract-1', {
      cancelAtCycleEnd: true,
    })).resolves.toMatchObject({ id: 'contract-1', cancelAtCycleEnd: true });

    expect(api.get).toHaveBeenCalledWith('/customer/recurring-subscription-purchases/contracts');
    expect(api.post).toHaveBeenCalledWith(
      '/customer/recurring-subscription-purchases/contracts/contract-1/cancel',
      { cancelAtCycleEnd: true },
    );
  });

});

describe('Management organization analytics API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('requests the organization sales report using the explicit UTC window', async () => {
    const report = {
      fromUtc: '2026-12-01T00:00:00.000Z',
      toUtc: '2026-12-23T00:00:00.000Z',
      branchCount: 1,
      activeBranchCount: 1,
      orderCount: 2,
      orderValueByCurrency: [{ currencyCode: 'INR', count: 2, amount: 209 }],
      capturedPaymentsByCurrency: [],
      refundedPaymentsByCurrency: [],
      branches: [],
      cancelledOrdersByCurrency: [{ currencyCode: 'INR', count: 1, amount: 80 }],
      salesByChannel: [{ channel: 'dineIn', currencyCode: 'INR', orderCount: 2, orderValue: 209 }],
      dailySales: [{ utcDate: '2026-12-01', currencyCode: 'INR', orderCount: 2, orderValue: 209 }],
      topProducts: [{
        productId: 'product-1', productName: 'Burger', unitCode: 'each',
        currencyCode: 'INR', unitsSold: 2, netLineSubtotal: 190, orderCount: 2,
      }],
      capturedPaymentsByMethod: [{ method: 'upi', currencyCode: 'INR', count: 2, amount: 209 }],
    };
    vi.mocked(api.get).mockResolvedValue({ data: report } as never);

    await expect(managementAnalyticsService.sales(report.fromUtc, report.toUtc)).resolves.toEqual(report);

    expect(api.get).toHaveBeenCalledWith('/management/reports/sales', {
      params: { fromUtc: report.fromUtc, toUtc: report.toUtc },
    });
  });
});


describe('Management operational read APIs', () => {
  beforeEach(() => vi.clearAllMocks());

  it('requests inventory with server-side branch scope, search and pagination', async () => {
    const page = { items: [], totalCount: 0, page: 2, pageSize: 25, totalPages: 0 };
    vi.mocked(api.get).mockResolvedValue({ data: page } as never);

    await expect(managementOperationsService.inventory({
      branchId: 'branch-1',
      search: 'burger',
      page: 2,
      pageSize: 25,
    })).resolves.toEqual(page);

    expect(api.get).toHaveBeenCalledWith('/management/inventory', {
      params: { branchId: 'branch-1', search: 'burger', page: 2, pageSize: 25 },
    });
  });

  it('requests organization orders with status, channel and explicit UTC bounds', async () => {
    const page = { items: [], totalCount: 0, page: 1, pageSize: 25, totalPages: 0 };
    vi.mocked(api.get).mockResolvedValue({ data: page } as never);

    await managementOperationsService.orders({
      branchId: 'branch-1',
      status: 'Completed',
      channel: 'DineIn',
      fromUtc: '2026-12-01T00:00:00.000Z',
      toUtc: '2026-12-24T00:00:00.000Z',
      page: 1,
      pageSize: 25,
    });

    expect(api.get).toHaveBeenCalledWith('/management/orders', {
      params: {
        branchId: 'branch-1',
        status: 'Completed',
        channel: 'DineIn',
        fromUtc: '2026-12-01T00:00:00.000Z',
        toUtc: '2026-12-24T00:00:00.000Z',
        page: 1,
        pageSize: 25,
      },
    });
  });

  it('requests payments with method, status, date and search filters', async () => {
    const page = { items: [], totalCount: 0, page: 1, pageSize: 25, totalPages: 0 };
    vi.mocked(api.get).mockResolvedValue({ data: page } as never);

    await managementOperationsService.payments({
      status: 'Refunded',
      method: 'Card',
      fromUtc: '2026-12-01T00:00:00.000Z',
      search: 'ORD-100',
      page: 1,
      pageSize: 25,
    });

    expect(api.get).toHaveBeenCalledWith('/management/payments', {
      params: {
        status: 'Refunded',
        method: 'Card',
        fromUtc: '2026-12-01T00:00:00.000Z',
        search: 'ORD-100',
        page: 1,
        pageSize: 25,
      },
    });
  });
});


describe('Management stock count and waste commands', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists batch options for one selected Management branch', async () => {
    const response = { items: [], totalCount: 0, page: 1, pageSize: 100, totalPages: 0 };
    vi.mocked(api.get).mockResolvedValue({ data: response } as never);

    await expect(managementOperationsService.inventoryBatches('branch-1', {
      search: 'LOT',
      page: 1,
      pageSize: 100,
    })).resolves.toEqual(response);

    expect(api.get).toHaveBeenCalledWith('/management/inventory/branch-1/batches', {
      params: { search: 'LOT', page: 1, pageSize: 100 },
    });
  });

  it('posts an idempotent physical stock count through the Management API', async () => {
    const request = {
      idempotencyKey: 'stock-count-request-1',
      countedOn: '2026-12-23',
      notes: 'Monthly physical count',
      items: [{ batchId: 'batch-1', countedQuantity: 92 }],
    };
    const response = { id: 'count-1', countNumber: 'SC-1' };
    vi.mocked(api.post).mockResolvedValue({ data: response } as never);

    await expect(managementOperationsService.createStockCount('branch-1', request))
      .resolves.toEqual(response);

    expect(api.post).toHaveBeenCalledWith(
      '/management/inventory/branch-1/stock-counts',
      request,
    );
  });

  it('posts reason-coded waste with the selected batch and quantity', async () => {
    const request = {
      idempotencyKey: 'waste-request-1',
      category: 'Spoilage' as const,
      reason: 'Spoilage found during inspection',
      items: [{ batchId: 'batch-1', quantity: 2 }],
    };
    const response = { id: 'waste-1', wasteNumber: 'WS-1' };
    vi.mocked(api.post).mockResolvedValue({ data: response } as never);

    await expect(managementOperationsService.createWasteRecord('branch-1', request))
      .resolves.toEqual(response);

    expect(api.post).toHaveBeenCalledWith(
      '/management/inventory/branch-1/waste',
      request,
    );
  });
});


describe('Management inventory history API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists stock count history and retrieves a selected count detail', async () => {
    const page = { items: [], totalCount: 0, page: 1, pageSize: 10, totalPages: 1 };
    const detail = { id: 'count-1', countNumber: 'SC-1', items: [] };
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: page } as never)
      .mockResolvedValueOnce({ data: detail } as never);

    await expect(managementOperationsService.stockCounts('branch-1', {
      search: 'SC-',
      page: 1,
      pageSize: 10,
    })).resolves.toEqual(page);
    await expect(managementOperationsService.stockCount('branch-1', 'count-1')).resolves.toEqual(detail);

    expect(api.get).toHaveBeenNthCalledWith(1, '/management/inventory/branch-1/stock-counts', {
      params: { search: 'SC-', page: 1, pageSize: 10 },
    });
    expect(api.get).toHaveBeenNthCalledWith(2, '/management/inventory/branch-1/stock-counts/count-1');
  });

  it('lists waste history and retrieves a selected waste detail', async () => {
    const page = { items: [], totalCount: 0, page: 2, pageSize: 10, totalPages: 3 };
    const detail = { id: 'waste-1', wasteNumber: 'WS-1', items: [] };
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: page } as never)
      .mockResolvedValueOnce({ data: detail } as never);

    await expect(managementOperationsService.wasteRecords('branch-1', {
      search: 'damaged',
      page: 2,
      pageSize: 10,
    })).resolves.toEqual(page);
    await expect(managementOperationsService.wasteRecord('branch-1', 'waste-1')).resolves.toEqual(detail);

    expect(api.get).toHaveBeenNthCalledWith(1, '/management/inventory/branch-1/waste', {
      params: { search: 'damaged', page: 2, pageSize: 10 },
    });
    expect(api.get).toHaveBeenNthCalledWith(2, '/management/inventory/branch-1/waste/waste-1');
  });
});

describe('Management inventory control actions', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches batch-level ledger balances for a selected branch', async () => {
    const response = { items: [], totalCount: 0, page: 1, pageSize: 100, totalPages: 0 };
    vi.mocked(api.get).mockResolvedValue({ data: response } as never);

    await expect(managementOperationsService.inventoryBatches('branch-1', {
      search: 'LOT',
      page: 2,
      pageSize: 100,
    })).resolves.toEqual(response);

    expect(api.get).toHaveBeenCalledWith('/management/inventory/branch-1/batches', {
      params: { search: 'LOT', page: 2, pageSize: 100 },
    });
  });

  it('posts physical count lines with an idempotency key', async () => {
    const body = {
      idempotencyKey: 'count-attempt-1',
      countedOn: '2026-12-23',
      notes: 'Monthly stock verification',
      items: [{ batchId: 'batch-1', countedQuantity: 92 }],
    };
    const response = { id: 'count-1', countNumber: 'SC-1', items: [] };
    vi.mocked(api.post).mockResolvedValue({ data: response } as never);

    await expect(managementOperationsService.createStockCount('branch-1', body))
      .resolves.toEqual(response);

    expect(api.post).toHaveBeenCalledWith(
      '/management/inventory/branch-1/stock-counts',
      body,
    );
  });

  it('posts waste category, reason and batch quantity through Management', async () => {
    const body = {
      idempotencyKey: 'waste-attempt-1',
      category: 'Spoilage' as const,
      reason: 'Spoilage found in cold storage',
      items: [{ batchId: 'batch-1', quantity: 2 }],
    };
    const response = { id: 'waste-1', wasteNumber: 'WS-1', items: [] };
    vi.mocked(api.post).mockResolvedValue({ data: response } as never);

    await expect(managementOperationsService.createWasteRecord('branch-1', body))
      .resolves.toEqual(response);

    expect(api.post).toHaveBeenCalledWith(
      '/management/inventory/branch-1/waste',
      body,
    );
  });
});

describe('Management operational detail APIs', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches a read-only order detail by its opaque order identifier', async () => {
    const detail = {
      orderId: 'order-1',
      orderNumber: 'ORD-100',
      items: [],
      payments: [],
      grandTotal: 100,
    };
    vi.mocked(api.get).mockResolvedValue({ data: detail } as never);

    await expect(managementOperationsService.orderDetail('order-1')).resolves.toEqual(detail);
    expect(api.get).toHaveBeenCalledWith('/management/orders/order-1');
  });

  it('fetches read-only payment lifecycle detail without additional query parameters', async () => {
    const detail = {
      paymentId: 'payment-1',
      orderId: 'order-1',
      status: 'refunded',
      amount: 100,
    };
    vi.mocked(api.get).mockResolvedValue({ data: detail } as never);

    await expect(managementOperationsService.paymentDetail('payment-1')).resolves.toEqual(detail);
    expect(api.get).toHaveBeenCalledWith('/management/payments/payment-1');
  });
});
