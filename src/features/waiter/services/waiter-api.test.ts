import { afterEach, describe, expect, it, vi } from 'vitest';
import { diningService } from '../../../shared/services/dining-service';
import { waiterService } from './waiter-api';

describe('waiter service boundary', () => {
  afterEach(() => vi.restoreAllMocks());

  it('resolves a table QR through the branch-scoped dining API', async () => {
    const resolved = { tableId: 'table-1', tableCode: 'A01', diningAreaName: 'Family Room', seatingCapacity: 4 };
    const lookup = vi.spyOn(diningService, 'resolveQr').mockResolvedValue(resolved);
    await expect(waiterService.resolveTableQr('branch-1', 'qr-a01')).resolves.toEqual(resolved);
    expect(lookup).toHaveBeenCalledWith('branch-1', 'qr-a01');
  });
});
