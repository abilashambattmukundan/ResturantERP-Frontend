import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { diningService } from '../../../shared/services/dining-service';
import { waiterService } from './waiter-api';

vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

describe('waiter service boundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('resolves a table QR through the branch-scoped dining API', async () => {
    const resolved = { tableId: 'table-1', tableCode: 'A01', diningAreaName: 'Family Room', seatingCapacity: 4 };
    const lookup = vi.spyOn(diningService, 'resolveQr').mockResolvedValue(resolved);
    await expect(waiterService.resolveTableQr('branch-1', 'qr-a01')).resolves.toEqual(resolved);
    expect(lookup).toHaveBeenCalledWith('branch-1', 'qr-a01');
  });

  it('lists guest service requests with an optional status filter', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ id: 'request-1' }] } as never);
    await expect(waiterService.guestRequests('branch-1', 'open')).resolves.toHaveLength(1);
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/waiter/guest-requests', { params: { status: 'open' } });
  });

  it('uses the Waiter branch request lifecycle and audit routes', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'request-1' } } as never);
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await waiterService.acknowledgeGuestRequest('branch-1', 'request-1');
    await waiterService.completeGuestRequest('branch-1', 'request-1');
    await waiterService.cancelGuestRequest('branch-1', 'request-1');
    await waiterService.guestRequestAudit('branch-1', 'request-1');
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/waiter/guest-requests/request-1/acknowledge');
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/waiter/guest-requests/request-1/complete');
    expect(api.post).toHaveBeenCalledWith('/branches/branch-1/waiter/guest-requests/request-1/cancel');
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/waiter/guest-requests/request-1/audit-events');
  });
});
