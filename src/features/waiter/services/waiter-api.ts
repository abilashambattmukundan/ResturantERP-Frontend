import { diningService } from '../../../shared/services/dining-service';

export const waiterService = {
  resolveTableQr: async (branchId: string, qrIdentifier: string) =>
    diningService.resolveQr(branchId, qrIdentifier),
};
