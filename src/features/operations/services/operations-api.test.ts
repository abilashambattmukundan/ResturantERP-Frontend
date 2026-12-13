import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { inventoryService } from './operations-api';
vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
describe('operations API service', () => {
  beforeEach(() => vi.clearAllMocks());
  it('loads inventory balances for the selected branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await inventoryService.balances('branch-1');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/inventory/balances');
  });
});