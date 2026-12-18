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

  it('loads audited POS receipt print and reprint history', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ actorObjectId: 'staff-1', occurredAtUtc: '2026-12-15T09:00:00Z', printNumber: 2 }] } as never);
    const history = await orderEntryService.receiptPrintHistory('order-1');
    expect(api.get).toHaveBeenCalledWith('/orders/order-1/receipt/print-history');
    expect(history[0].printNumber).toBe(2);
  });

  it('lists branch orders with server-side filters', async () => {
    const filters = { status: 'placed', channel: 'DineIn', search: 'R-1024', take: 50 };
    vi.mocked(api.get).mockResolvedValue({ data: [{ id: 'order-1', orderNumber: 'R-1024' }] } as never);
    const rows = await orderEntryService.listBranchOrders('branch-1', filters);
    expect(rows).toHaveLength(1);
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/orders/', { params: filters });
  });

  it('starts card and UPI payments with a stable idempotency key', async () => {
    const payload = { method: 'Card', idempotencyKey: 'payment-key-1' };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'payment-1', gatewayOrderId: 'order_gateway_1' } } as never);
    await orderEntryService.startPayment('order-1', payload);
    expect(api.post).toHaveBeenCalledWith('/orders/order-1/payments', payload);
  });
});