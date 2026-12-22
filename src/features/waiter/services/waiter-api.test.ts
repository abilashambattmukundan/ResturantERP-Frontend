import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { diningService } from '../../../shared/services/dining-service';
import { waiterService } from './waiter-api';

vi.mock('../../../lib/api', () => ({
  api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

describe('waiter service boundary', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.restoreAllMocks());

  it('resolves a table QR through the branch-scoped dining API', async () => {
    const resolved = { tableId: 'table-1', tableCode: 'A01', diningAreaName: 'Family Room', seatingCapacity: 4 };
    const lookup = vi.spyOn(diningService, 'resolveQr').mockResolvedValue(resolved);
    await expect(waiterService.resolveTableQr('branch-1', 'qr-a01')).resolves.toEqual(resolved);
    expect(lookup).toHaveBeenCalledWith('branch-1', 'qr-a01');
  });

  it('lists guest service requests on the branch-scoped Waiter queue', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [{ id: 'request-1' }] } as never);
    await expect(waiterService.guestServiceRequests('branch-1', 'Open')).resolves.toHaveLength(1);
    expect(api.get).toHaveBeenCalledWith('/branches/branch-1/waiter/guest-service-requests', {
      params: { status: 'Open' },
    });
  });

  it('claims, completes and cancels requests using the backend lifecycle routes', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'request-1' } } as never);
    await waiterService.claimGuestServiceRequest('branch-1', 'request-1');
    await waiterService.completeGuestServiceRequest('branch-1', 'request-1');
    await waiterService.cancelGuestServiceRequest('branch-1', 'request-1');
    expect(api.post).toHaveBeenNthCalledWith(
      1,
      '/branches/branch-1/waiter/guest-service-requests/request-1/claim',
    );
    expect(api.post).toHaveBeenNthCalledWith(
      2,
      '/branches/branch-1/waiter/guest-service-requests/request-1/complete',
    );
    expect(api.post).toHaveBeenNthCalledWith(
      3,
      '/branches/branch-1/waiter/guest-service-requests/request-1/cancel',
    );
  });

  it('rotates and revokes the table guest token using manager endpoints', async () => {
    vi.mocked(api.post).mockResolvedValue({
      data: { tableId: 'table-1', tableCode: 'A01', guestToken: 'one-time-token', credentialShownOnce: true },
    } as never);
    vi.mocked(api.delete).mockResolvedValue({ data: undefined } as never);
    await expect(waiterService.rotateGuestServiceAccess('branch-1', 'table-1')).resolves.toMatchObject({
      guestToken: 'one-time-token',
      credentialShownOnce: true,
    });
    await waiterService.revokeGuestServiceAccess('branch-1', 'table-1');
    expect(api.post).toHaveBeenCalledWith(
      '/branches/branch-1/dining-tables/table-1/guest-service-access/rotate',
    );
    expect(api.delete).toHaveBeenCalledWith(
      '/branches/branch-1/dining-tables/table-1/guest-service-access/',
    );
  });
});
