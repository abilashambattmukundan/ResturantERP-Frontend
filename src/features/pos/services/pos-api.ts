import { api } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';
import { orderEntryService } from '../../../shared/services/order-entry-api';
import type { PaymentRequest, PaymentResponse } from '../../../shared/components/OrderEntryWorkspace';

export const posOrderService = {
  ...orderEntryService,
  startPosPayment: async (branchId: string, orderId: string, body: PaymentRequest) =>
    (await api.post<PaymentResponse>(
      endpoints.posPayment(branchId, orderId),
      body,
    )).data,
};

export type { OrderSummary } from '../../../shared/services/order-entry-api';
export type { OperationalMenu } from '../../../shared/contracts/operational-menu';
