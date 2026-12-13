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

  it('starts card and UPI payments with a stable idempotency key', async () => {
    const payload = { method: 'Card', idempotencyKey: 'payment-key-1' };
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'payment-1', gatewayOrderId: 'order_gateway_1' } } as never);
    await orderEntryService.startPayment('order-1', payload);
    expect(api.post).toHaveBeenCalledWith('/orders/order-1/payments', payload);
  });
});