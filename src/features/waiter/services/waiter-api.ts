import { api } from '../../../lib/api';
import { diningService } from '../../../shared/services/dining-service';
import type { WaiterTableLookup } from '../types/waiter';


export type WaiterGuestRequestStatus = 'open' | 'acknowledged' | 'completed' | 'cancelled';
export type WaiterGuestRequestType = 'assistance' | 'water' | 'bill' | 'cutlery' | 'other';
export type WaiterGuestRequest = {
  id: string;
  diningTableId: string;
  tableCode: string;
  requestType: WaiterGuestRequestType;
  status: WaiterGuestRequestStatus;
  guestName?: string | null;
  message?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  acknowledgedAtUtc?: string | null;
  completedAtUtc?: string | null;
  cancelledAtUtc?: string | null;
};
export type WaiterGuestRequestAuditEvent = {
  id: string;
  actorType: 'guest' | 'staff';
  actorUserId?: string | null;
  action: string;
  occurredAtUtc: string;
  detail?: string | null;
};

export const waiterService = {
  resolveTableQr: async (branchId: string, qrIdentifier: string): Promise<WaiterTableLookup> =>
    diningService.resolveQr(branchId, qrIdentifier) as Promise<WaiterTableLookup>,
  guestRequests: async (branchId: string, status?: WaiterGuestRequestStatus) =>
    (await api.get<WaiterGuestRequest[]>('/branches/' + branchId + '/waiter/guest-requests', { params: { status } })).data,
  acknowledgeGuestRequest: async (branchId: string, requestId: string) =>
    (await api.post<WaiterGuestRequest>('/branches/' + branchId + '/waiter/guest-requests/' + requestId + '/acknowledge')).data,
  completeGuestRequest: async (branchId: string, requestId: string) =>
    (await api.post<WaiterGuestRequest>('/branches/' + branchId + '/waiter/guest-requests/' + requestId + '/complete')).data,
  cancelGuestRequest: async (branchId: string, requestId: string) =>
    (await api.post<WaiterGuestRequest>('/branches/' + branchId + '/waiter/guest-requests/' + requestId + '/cancel')).data,
  guestRequestAudit: async (branchId: string, requestId: string) =>
    (await api.get<WaiterGuestRequestAuditEvent[]>('/branches/' + branchId + '/waiter/guest-requests/' + requestId + '/audit-events')).data,
};
