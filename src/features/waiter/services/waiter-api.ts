import { api } from '../../../lib/api';
import { diningService } from '../../../shared/services/dining-service';
import type { WaiterTableLookup } from '../types/waiter';

export type GuestServiceRequest = {
  id: string;
  branchId: string;
  diningTableId: string;
  tableCode: string;
  requestType: 'Assistance' | 'Water' | 'Bill' | 'Cleaning' | 'Other' | string;
  guestName?: string | null;
  note?: string | null;
  status: 'Open' | 'InProgress' | 'Completed' | 'Cancelled' | string;
  claimedByUserId?: string | null;
  claimedAtUtc?: string | null;
  completedAtUtc?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
};

export type GuestTableAccess = {
  tableId: string;
  tableCode: string;
  guestToken: string;
  credentialShownOnce: true;
  rotatedAtUtc: string;
};

export const waiterService = {
  resolveTableQr: async (branchId: string, qrIdentifier: string): Promise<WaiterTableLookup> =>
    diningService.resolveQr(branchId, qrIdentifier) as Promise<WaiterTableLookup>,

  guestServiceRequests: async (branchId: string, status?: string): Promise<GuestServiceRequest[]> =>
    (await api.get<GuestServiceRequest[]>('/branches/' + branchId + '/waiter/guest-service-requests', {
      params: status ? { status } : undefined,
    })).data,

  claimGuestServiceRequest: async (branchId: string, requestId: string) =>
    (await api.post<GuestServiceRequest>(
      '/branches/' + branchId + '/waiter/guest-service-requests/' + requestId + '/claim',
    )).data,

  completeGuestServiceRequest: async (branchId: string, requestId: string) =>
    (await api.post<GuestServiceRequest>(
      '/branches/' + branchId + '/waiter/guest-service-requests/' + requestId + '/complete',
    )).data,

  rotateGuestTableAccess: async (branchId: string, tableId: string) =>
    (await api.post<GuestTableAccess>(
      '/branches/' + branchId + '/dining-tables/' + tableId + '/guest-service-access/rotate',
    )).data,

  revokeGuestTableAccess: async (branchId: string, tableId: string) =>
    (await api.delete('/branches/' + branchId + '/dining-tables/' + tableId + '/guest-service-access/')).data,
};
