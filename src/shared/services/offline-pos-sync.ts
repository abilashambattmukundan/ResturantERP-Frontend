import type {
  EncryptedOfflinePosOutbox,
  OfflinePosPayload,
  OfflinePosRecord,
  OfflinePosScope,
  OfflinePosRecordStatus,
} from './offline-pos-outbox';

export type OfflinePosPayment = {
  id: string;
  amount: number;
  status: string;
};

export type OfflinePosOrder = {
  id: string;
  orderNumber?: string;
  status: string;
  subtotal?: number;
  grandTotal?: number;
  totalAmount?: number;
  currencyCode?: string;
  payments?: OfflinePosPayment[];
};

export type OfflinePosPaymentResult = { id: string; status: string; amount: number };

export type OfflinePosSyncApi = {
  createOrder: (branchId: string, request: OfflinePosPayload['orderRequest']) => Promise<OfflinePosOrder>;
  getOrder: (orderId: string) => Promise<OfflinePosOrder>;
  confirmOrder: (orderId: string) => Promise<OfflinePosOrder>;
  recordCash: (orderId: string, request: { method: 'Cash'; idempotencyKey: string; amount: number; registerId: string }) => Promise<OfflinePosPaymentResult>;
};

export type OfflinePosSyncResult = {
  record: OfflinePosRecord;
  status: Extract<OfflinePosRecordStatus, 'completed' | 'needs-attention' | 'queued'>;
  message: string;
};

export interface OfflinePosOutboxWriter {
  save(scope: OfflinePosScope, record: OfflinePosRecord, status: OfflinePosRecordStatus, owner?: string | null): Promise<void>;
}

function needsOperatorAttention(error: unknown): boolean {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as { status?: number; response?: { status?: number } };
    const status = candidate.status ?? candidate.response?.status;
    return typeof status === 'number' && status >= 400 && status < 500;
  }
  return false;
}

export async function synchronizeOfflinePosOrder(
  scope: OfflinePosScope,
  record: OfflinePosRecord,
  outbox: OfflinePosOutboxWriter,
  api: OfflinePosSyncApi,
  leaseOwner: string,
): Promise<OfflinePosSyncResult> {
  let payload: OfflinePosPayload = { ...record.payload };
  const persist = async (status: OfflinePosRecordStatus) => {
    record = { ...record, payload: { ...payload }, status, updatedAtUtc: new Date().toISOString() };
    await outbox.save(scope, record, status, leaseOwner);
  };

  try {
    if (payload.stage === 'queued') {
      const created = await api.createOrder(scope.branchId, payload.orderRequest);
      payload = { ...payload, stage: 'created', orderId: created.id, orderNumber: created.orderNumber ?? null };
      await persist('syncing');
    }

    if (payload.stage === 'created') {
      if (!payload.orderId) throw new Error('Offline order has no server order ID after creation.');
      let current = await api.getOrder(payload.orderId);
      const status = current.status.toLowerCase();
      if (['cancelled', 'voided', 'rejected'].includes(status)) {
        const error = new Error('The order was cancelled or rejected before offline synchronization completed.') as Error & { status: number };
        error.status = 409;
        throw error;
      }
      if (!['placed', 'confirmed', 'inpreparation', 'ready', 'completed'].includes(status)) {
        const error = new Error('The server order is not in a state that can be safely treated as confirmed. Review it in POS before retrying.') as Error & { status: number };
        error.status = 409;
        throw error;
      }

      // A draft can wait offline while catalogue pricing changes. Never confirm it
      // at a different server subtotal until a staff member explicitly accepts the
      // exact current subtotal/currency; a later change triggers another review.
      const acceptedSubtotal = payload.acceptedServerSubtotal ?? payload.estimatedSubtotal;
      const acceptedCurrency = payload.acceptedServerCurrencyCode ?? payload.estimatedCurrencyCode;
      const serverSubtotal = typeof current.subtotal === 'number' ? current.subtotal : null;
      const serverCurrency = current.currencyCode ?? null;
      const subtotalChanged = acceptedSubtotal !== null && acceptedSubtotal !== undefined &&
        serverSubtotal !== null && Math.abs(serverSubtotal - acceptedSubtotal) >= 0.01;
      const currencyChanged = Boolean(acceptedCurrency && serverCurrency &&
        acceptedCurrency.toUpperCase() !== serverCurrency.toUpperCase());
      if (subtotalChanged || currencyChanged) {
        payload = { ...payload, serverSubtotal, serverCurrencyCode: serverCurrency };
        const estimateLabel = acceptedCurrency
          ? acceptedCurrency + ' ' + Number(acceptedSubtotal).toFixed(2)
          : Number(acceptedSubtotal).toFixed(2);
        const serverLabel = serverCurrency
          ? serverCurrency + ' ' + Number(serverSubtotal ?? 0).toFixed(2)
          : Number(serverSubtotal ?? 0).toFixed(2);
        const error = new Error(
          'The offline order subtotal changed. Local/previously accepted subtotal: ' +
          estimateLabel + '; current server subtotal: ' + serverLabel +
          '. Review the server amount and explicitly accept it before Kitchen confirmation or cash synchronization.',
        ) as Error & { status: number };
        error.status = 409;
        throw error;
      }

      if (status === 'placed') {
        current = await api.confirmOrder(payload.orderId);
        const confirmedStatus = current.status.toLowerCase();
        if (!['confirmed', 'inpreparation', 'ready', 'completed'].includes(confirmedStatus)) {
          const error = new Error('The server did not confirm the offline order. Review the order before retrying.') as Error & { status: number };
          error.status = 409;
          throw error;
        }
      }
      payload = { ...payload, stage: 'confirmed', orderNumber: current.orderNumber ?? payload.orderNumber };
      await persist('syncing');
    }

    if (payload.stage === 'confirmed' && payload.cashAmountReceived > 0) {
      if (!payload.orderId) throw new Error('Offline cash payment has no server order ID.');
      if (!payload.registerId) {
        const error = new Error('A POS register must be selected when cash was received while offline.') as Error & { status: number };
        error.status = 409;
        throw error;
      }
      const current = await api.getOrder(payload.orderId);
      if (['cancelled', 'voided', 'rejected'].includes(current.status.toLowerCase())) {
        const error = new Error('The order was cancelled or rejected before offline cash synchronization completed.') as Error & { status: number };
        error.status = 409;
        throw error;
      }
      const total = Number(current.grandTotal ?? current.totalAmount);
      if (!Number.isFinite(total) || total < 0) throw new Error('The server order total could not be verified before recording offline cash.');
      // Submit the original stable key even when the balance now looks lower. If a previous
      // request committed but its response was lost, the server returns that idempotent
      // payment before checking the new outstanding balance. New payments still undergo
      // authoritative due/register checks inside StartPaymentCoreAsync.
      const payment = await api.recordCash(payload.orderId, {
        method: 'Cash',
        idempotencyKey: payload.paymentIdempotencyKey,
        amount: payload.cashAmountReceived,
        registerId: payload.registerId,
      });
      if (payment.status.toLowerCase() !== 'captured') {
        const error = new Error('The server did not confirm the offline cash payment. Review the payment before retrying.') as Error & { status: number };
        error.status = 409;
        throw error;
      }
    }

    payload = { ...payload, stage: 'completed', lastError: null };
    await persist('completed');
    return { record, status: 'completed', message: 'Order and any declared cash receipt were synchronized.' };
  } catch (error) {
    const attention = needsOperatorAttention(error);
    const message = error instanceof Error ? error.message : 'Offline order synchronization failed.';
    payload = { ...payload, lastError: message };
    await persist(attention ? 'needs-attention' : 'queued');
    return { record, status: attention ? 'needs-attention' : 'queued', message };
  }
}

export async function synchronizeOfflinePosQueue(
  scope: OfflinePosScope,
  outbox: EncryptedOfflinePosOutbox,
  api: OfflinePosSyncApi,
): Promise<OfflinePosSyncResult[]> {
  const owner = crypto.randomUUID();
  const results: OfflinePosSyncResult[] = [];
  while (true) {
    const next = await outbox.claimNext(scope, owner);
    if (!next) break;
    const result = await synchronizeOfflinePosOrder(scope, next, outbox, api, owner);
    results.push(result);
    if (result.status === 'queued') break;
  }
  return results;
}
