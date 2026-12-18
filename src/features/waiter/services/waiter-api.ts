import { api } from '../../../lib/api';
import { diningService } from '../../../shared/services/dining-service';
import type { WaiterTableLookup } from '../types/waiter';

export type WaiterGuestServiceRequestStatus = 'Open' | 'InProgress' | 'Completed' | 'Cancelled';
export type WaiterGuestServiceRequestType = 'Assistance' | 'Water' | 'Bill' | 'Cleaning' | 'Other';

export type WaiterGuestServiceRequest = {
  id: string;
  branchId: string;
  diningTableId: string;
  tableCode: string;
  requestType: WaiterGuestServiceRequestType;
  guestName: string | null;
  note: string | null;
  status: WaiterGuestServiceRequestStatus;
  claimedByUserId: string | null;
  claimedAtUtc: string | null;
  completedAtUtc: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
};

export type WaiterGuestServiceAccess = {
  tableId: string;
  tableCode: string;
  guestToken: string;
  credentialShownOnce: boolean;
  rotatedAtUtc: string;
};

export const waiterService = {
  resolveTableQr: async (branchId: string, qrIdentifier: string): Promise<WaiterTableLookup> =>
    diningService.resolveQr(branchId, qrIdentifier) as Promise<WaiterTableLookup>,

  guestServiceRequests: async (branchId: string, status?: WaiterGuestServiceRequestStatus) =>
    (await api.get<WaiterGuestServiceRequest[]>(
      '/branches/' + branchId + '/waiter/guest-service-requests',
      { params: { status } },
    )).data,

  claimGuestServiceRequest: async (branchId: string, requestId: string) =>
    (await api.post<WaiterGuestServiceRequest>(
      '/branches/' + branchId + '/waiter/guest-service-requests/' + requestId + '/claim',
    )).data,

  completeGuestServiceRequest: async (branchId: string, requestId: string) =>
    (await api.post<WaiterGuestServiceRequest>(
      '/branches/' + branchId + '/waiter/guest-service-requests/' + requestId + '/complete',
    )).data,
  cancelGuestServiceRequest: async (branchId: string, requestId: string) =>
    (await api.post<WaiterGuestServiceRequest>(
      '/branches/' + branchId + '/waiter/guest-service-requests/' + requestId + '/cancel',
    )).data,


  rotateGuestServiceAccess: async (branchId: string, tableId: string) =>
    (await api.post<WaiterGuestServiceAccess>(
      '/branches/' + branchId + '/dining-tables/' + tableId + '/guest-service-access/rotate',
    )).data,

  revokeGuestServiceAccess: async (branchId: string, tableId: string) =>
    (await api.delete(
      '/branches/' + branchId + '/dining-tables/' + tableId + '/guest-service-access/',
    )).data,
};
