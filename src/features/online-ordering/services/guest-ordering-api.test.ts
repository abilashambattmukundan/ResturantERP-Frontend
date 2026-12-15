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

  it('sends guest access tokens only through the guest-order header', async () => {
    vi.mocked(publicApi.get).mockResolvedValue({ data: { status: 'Placed' } } as never);
    await guestOrderingService.status('branch-1', 'order-1', 'guest-token');
    expect(publicApi.get).toHaveBeenCalledWith('/public/branches/branch-1/orders/order-1/status', {
      headers: { 'X-Guest-Order-Token': 'guest-token' },
    });
  });
});
