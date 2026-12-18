import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../lib/api';
import { orderEntryService } from './order-entry-api';
vi.mock('../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
describe('shared order entry API', () => {
  beforeEach(() => vi.clearAllMocks());
  it('creates orders using the selected branch route', async () => {
    const payload = { idempotencyKey: 'key-1', items: [] };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'order-1' } } as never);
    await orderEntryService.create('branch-1', payload);
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/orders/', payload);
  });

  it('lists branch orders using the shared paginated POS and Waiter contract', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: {
      items: [{ id: 'order-1', branchId: 'branch-1', orderNumber: 'ORD-1', channel: 'DineIn',
        status: 'placed', currencyCode: 'INR', subtotal: 100, taxTotal: 0, grandTotal: 100,
        createdAtUtc: '2026-12-18T09:00:00Z', items: [] }],
      page: 2, pageSize: 25, totalCount: 26, totalPages: 2, hasNextPage: false,
    } } as never);
    const result = await orderEntryService.listBranchOrders('branch-1', {
      activeOnly: true, search: 'ORD-1', page: 2, pageSize: 25,
    });
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/orders', {
      params: { activeOnly: true, search: 'ORD-1', page: 2, pageSize: 25 },
    });
    expect(result.items[0].id).toBe('order-1');
    expect(result.totalCount).toBe(26);
  });

  it('loads audited POS receipt print and reprint history', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ actorObjectId: 'staff-1', occurredAtUtc: '2026-12-15T09:00:00Z', printNumber: 2 }] } as never);
    const history = await orderEntryService.receiptPrintHistory('order-1');
    expect(api.get).toHaveBeenCalledWith('/orders/order-1/receipt/print-history');
    expect(history[0].printNumber).toBe(2);
  });

  it('starts card and UPI payments with a stable idempotency key', async () => {
    const payload = { method: 'Card', idempotencyKey: 'payment-key-1' };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'payment-1', gatewayOrderId: 'order_gateway_1' } } as never);
    await orderEntryService.startPayment('order-1', payload);
    expect(api.post).toHaveBeenCalledWith('/orders/order-1/payments', payload);
  });
});