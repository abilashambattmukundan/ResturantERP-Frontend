import { api } from '../../../lib/api';
import type {
  BillSplit,
  BillSplitAllocationRequest,
  BillSplitPaymentRequest,
  CreateBillSplitRequest,
  GuestReceipt,
} from '../types/bill-split';

const base = (branchId: string, orderId: string) =>
  '/branches/' + branchId + '/orders/' + orderId + '/bill-split';

export const billSplitApi = {
  create: async (branchId: string, orderId: string, body: CreateBillSplitRequest) =>
    (await api.post<BillSplit>(base(branchId, orderId), body)).data,
  get: async (branchId: string, orderId: string) =>
    (await api.get<BillSplit>(base(branchId, orderId))).data,
  allocate: async (branchId: string, orderId: string, allocations: BillSplitAllocationRequest[]) =>
    (await api.put<BillSplit>(base(branchId, orderId) + '/allocations', { allocations })).data,
  finalize: async (branchId: string, orderId: string) =>
    (await api.post<BillSplit>(base(branchId, orderId) + '/finalize')).data,
  reopen: async (branchId: string, orderId: string) =>
    (await api.post<BillSplit>(base(branchId, orderId) + '/reopen')).data,
  payParticipant: async (
    branchId: string,
    orderId: string,
    participantId: string,
    body: BillSplitPaymentRequest,
  ) =>
    (await api.post(base(branchId, orderId) + '/participants/' + participantId + '/payments', body)).data,
  printGuestReceipt: async (branchId: string, orderId: string, participantId: string) =>
    (await api.post<GuestReceipt>(
      base(branchId, orderId) + '/participants/' + participantId + '/receipt/print',
    )).data,
};
