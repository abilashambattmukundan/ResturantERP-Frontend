import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { tokenDisplayService } from './token-display-api';
vi.mock('../../../lib/api', () => ({ api: { get: vi.fn() } }));
describe('token display API service', () => {
  beforeEach(() => vi.clearAllMocks());
  it('requests active orders from the selected branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { orders: [] } } as never);
    await tokenDisplayService.tokenDisplayOrders('branch-2');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-2/token-display/active-orders');
  });
});