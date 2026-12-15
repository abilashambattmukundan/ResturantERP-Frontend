import { api } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type OperationalShiftStatus = 'scheduled' | 'active' | 'completed' | 'cancelled';
export type OperationalShift = {
  id: string;
  branchId: string;
  name: string;
  plannedStartUtc: string;
  plannedEndUtc: string;
  status: OperationalShiftStatus;
  scheduledByObjectId: string;
  startedByObjectId?: string | null;
  closedByObjectId?: string | null;
  cancelledByObjectId?: string | null;
  scheduledAtUtc: string;
  startedAtUtc?: string | null;
  closedAtUtc?: string | null;
  cancelledAtUtc?: string | null;
  openingNotes?: string | null;
  closingNotes?: string | null;
  cancellationReason?: string | null;
};

export type OperationsPulseSummary = {
  businessDateUtc: string;
  ordersCreated: number;
  capturedSalesByCurrency: Array<{ currencyCode: string; capturedAmount: number; paymentCount: number }>;
  queuedKitchenTickets: number;
  preparingKitchenTickets: number;
  readyKitchenTickets: number;
  inventoryBatches: number;
  openCashierSessions: number;
  scheduledShifts: number;
  activeShifts: number;
  completedShifts: number;
};

export const operationsShiftsService = {
  list: async (branchId: string, from?: string, to?: string) =>
    (await api.get<OperationalShift[]>(endpoints.operations.shifts(branchId), { params: { from, to } })).data,
  schedule: async (branchId: string, body: {
    name: string; plannedStartUtc: string; plannedEndUtc: string; openingNotes?: string | null;
  }) => (await api.post<OperationalShift>(endpoints.operations.shifts(branchId), body)).data,
  start: async (branchId: string, shiftId: string) =>
    (await api.post<OperationalShift>(endpoints.operations.shift(branchId, shiftId) + '/start')).data,
  complete: async (branchId: string, shiftId: string, closingNotes?: string | null) =>
    (await api.post<OperationalShift>(endpoints.operations.shift(branchId, shiftId) + '/complete', { closingNotes })).data,
  cancel: async (branchId: string, shiftId: string, reason: string) =>
    (await api.post<OperationalShift>(endpoints.operations.shift(branchId, shiftId) + '/cancel', { reason })).data,
  pulse: async (branchId: string, businessDate?: string) =>
    (await api.get<OperationsPulseSummary>(endpoints.operations.pulse(branchId), { params: { businessDate } })).data,
};
