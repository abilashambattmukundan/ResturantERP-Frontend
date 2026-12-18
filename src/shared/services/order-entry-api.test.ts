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

  it('lists only fully settled orders for the POS receipt workspace', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: {
      items: [{ id: 'order-1', grandTotal: 120, payments: [{ id: 'payment-1', amount: 120, status: 'captured' }] }],
      totalCount: 1, page: 1, pageSize: 25, totalPages: 1,
    } } as never);
    const result = await orderEntryService.listForBranch('branch-1', {
      paidOnly: true, search: 'ORD-1', channel: 'Takeaway', page: 1, pageSize: 25,
    });
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/orders', {
      params: { paidOnly: true, search: 'ORD-1', channel: 'Takeaway', page: 1, pageSize: 25 },
    });
    expect(result.items[0].id).toBe('order-1');
    expect(result.totalCount).toBe(1);
  });

  it('loads audited POS receipt print and reprint history', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ actorObjectId: 'staff-1', occurredAtUtc: '2026-12-15T09:00:00Z', printNumber: 2 }] } as never);
    const history = await orderEntryService.receiptPrintHistory('order-1');
    expect(api.get).toHaveBeenCalledWith('/orders/order-1/receipt/print-history');
    expect(history[0].printNumber).toBe(2);
  });

  it('records a receipt print before opening the browser print dialog', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { printNumber: 3, isReprint: true } } as never);
    const result = await orderEntryService.printReceipt('order-1');
    expect(api.post).toHaveBeenCalledWith('/orders/order-1/receipt/print');
    expect(result).toEqual({ printNumber: 3, isReprint: true });
  });

  it('starts card and UPI payments with a stable idempotency key', async () => {
    const payload = { method: 'Card', idempotencyKey: 'payment-key-1' };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'payment-1', gatewayOrderId: 'order_gateway_1' } } as never);
    await orderEntryService.startPayment('order-1', payload);
    expect(api.post).toHaveBeenCalledWith('/orders/order-1/payments', payload);
  });
});