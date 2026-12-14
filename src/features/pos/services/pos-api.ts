import { api } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';
import { orderEntryService } from '../../../shared/services/order-entry-api';
import type { PaymentRequest, PaymentResponse } from '../../../shared/components/OrderEntryWorkspace';

export type PosRefundRequest = {
  refundRequestId: string; paymentId: string; orderId: string; branchId: string;
  amount: number; currencyCode: string; reason: string; idempotencyKey: string; status: 'pending' | 'approved' | 'rejected' | 'settlement_pending' | 'processing' | 'settled' | 'settlement_failed';
  requestedBy: string; requestedAtUtc: string; decidedBy?: string | null; decidedAtUtc?: string | null; decisionReason?: string | null;
  settlementIdempotencyKey?: string | null; providerRefundId?: string | null;
};
export type PosRefundSubmission = { amount: number; reason: string; idempotencyKey: string };
export type PosRefundDecision = { reason?: string | null };
export type PosRefundSettlement = { idempotencyKey: string };

export const posOrderService = {
  ...orderEntryService,
  startPosPayment: async (branchId: string, orderId: string, body: PaymentRequest) =>
    (await api.post<PaymentResponse>(endpoints.posPayment(branchId, orderId), body)).data,
  listRefunds: async (branchId: string, paymentId: string) =>
    (await api.get<PosRefundRequest[]>(endpoints.posRefunds(branchId, paymentId))).data,
  requestRefund: async (branchId: string, paymentId: string, body: PosRefundSubmission) =>
    (await api.post<PosRefundRequest>(endpoints.posRefunds(branchId, paymentId), body)).data,
  decideRefund: async (branchId: string, paymentId: string, refundRequestId: string,
    decision: 'approve' | 'reject', body: PosRefundDecision) =>
    (await api.post<PosRefundRequest>(
      endpoints.posRefundDecision(branchId, paymentId, refundRequestId, decision), body,
    )).data,
  settleRefund: async (branchId: string, paymentId: string, refundRequestId: string,
    method: 'cash' | 'provider', body: PosRefundSettlement) =>
    (await api.post<PosRefundRequest>(
      endpoints.posRefundSettlement(branchId, paymentId, refundRequestId, method), body,
    )).data,
  reconcileRefund: async (branchId: string, paymentId: string, refundRequestId: string) =>
    (await api.post<PosRefundRequest>(
      endpoints.posRefundReconcile(branchId, paymentId, refundRequestId), {},
    )).data,
};

export type { OrderSummary } from '../../../shared/services/order-entry-api';
export type { OperationalMenu } from '../../../shared/contracts/operational-menu';
