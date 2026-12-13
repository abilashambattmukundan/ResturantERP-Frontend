import { diningService } from '../../../shared/services/dining-service';
import type { WaiterTableLookup } from '../types/waiter';

export const waiterService = {
  resolveTableQr: async (branchId: string, qrIdentifier: string): Promise<WaiterTableLookup> =>
    diningService.resolveQr(branchId, qrIdentifier) as Promise<WaiterTableLookup>,
};
