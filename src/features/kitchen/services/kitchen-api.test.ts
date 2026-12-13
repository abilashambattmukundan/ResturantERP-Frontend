import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { kitchenService } from './kitchen-api';

vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), patch: vi.fn() } }));

describe('kitchen API service', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads tickets scoped to the selected branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await kitchenService.tickets('branch-1');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/kitchen/tickets');
  });

  it('sends ticket status transitions to the branch-scoped endpoint', async () => {
    vi.mocked(api.patch).mockResolvedValue({ data: { id: 'ticket-1', status: 'Preparing' } } as never);
    await kitchenService.setStatus('branch-1', 'ticket-1', 'Preparing');
    expect(api.patch).toHaveBeenCalledWith('/branches/branch-1/kitchen/tickets/ticket-1/status', { status: 'Preparing' });
  });
});
