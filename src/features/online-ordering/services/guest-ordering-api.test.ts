import { beforeEach, describe, expect, it, vi } from 'vitest';
import { publicApi } from '../../../lib/api';
import { guestOrderingService } from './guest-ordering-api';

vi.mock('../../../lib/api', () => ({ publicApi: { get: vi.fn(), post: vi.fn() } }));

describe('guest ordering API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads the public menu without staff authorization', async () => {
    vi.mocked(publicApi.get).mockResolvedValue({ data: { products: [] } } as never);
    await guestOrderingService.menu('branch-1');
    expect(publicApi.get).toHaveBeenCalledWith('/public/branches/branch-1/menu');
  });

  it('creates a guest order with a caller-provided idempotency key', async () => {
    vi.mocked(publicApi.post).mockResolvedValue({ data: { id: 'order-1' } } as never);
    const body = {
      idempotencyKey: 'order-idempotency-1',
      guestAccessToken: 'high-entropy-guest-token',
      channel: 'Online' as const,
      items: [{ productId: 'product-1', quantity: 2 }],
    };

    await guestOrderingService.create('branch-1', body);

    expect(publicApi.post).toHaveBeenCalledWith(
      '/public/branches/branch-1/orders',
      body,
    );
  });

  it('starts guest payment with the guest token in a header and an idempotency key', async () => {
    vi.mocked(publicApi.post).mockResolvedValue({
      data: { gatewayOrderId: 'order_gateway_1', status: 'pending' },
    } as never);
    const payment = { method: 'Upi', idempotencyKey: 'payment-attempt-1' };

    await guestOrderingService.startPayment('branch-1', 'order-1', 'guest-token', payment);

    expect(publicApi.post).toHaveBeenCalledWith(
      '/public/branches/branch-1/orders/order-1/payments',
      payment,
      { headers: { 'X-Guest-Order-Token': 'guest-token' } },
    );
  });

  it('sends guest access tokens only through the guest-order header', async () => {
    vi.mocked(publicApi.get).mockResolvedValue({ data: { status: 'Placed' } } as never);
    await guestOrderingService.status('branch-1', 'order-1', 'guest-token');
    expect(publicApi.get).toHaveBeenCalledWith('/public/branches/branch-1/orders/order-1/status', {
      headers: { 'X-Guest-Order-Token': 'guest-token' },
    });
  });
  it('submits table QR service requests through the public API without staff credentials', async () => {
    vi.mocked(publicApi.post).mockResolvedValue({ data: { id: 'request-1', status: 'open' } } as never);
    const body = { qrIdentifier: 'table-qr-01', requestType: 'Water' as const, guestName: 'Guest', message: 'Water please' };
    await expect(guestOrderingService.createServiceRequest('branch-1', body)).resolves.toMatchObject({ id: 'request-1' });
    expect(publicApi.post).toHaveBeenCalledWith('/public/branches/branch-1/guest-requests', body);
  });


});
