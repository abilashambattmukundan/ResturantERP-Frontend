import { describe, expect, it } from 'vitest';
import { synchronizeOfflinePosOrder, type OfflinePosOutboxWriter, type OfflinePosSyncApi } from './offline-pos-sync';
import type { OfflinePosRecord, OfflinePosScope } from './offline-pos-outbox';

const scope: OfflinePosScope = { organizationId: 'org-1', userId: 'user-1', branchId: 'branch-1', applicationCode: 'pos' };
function record(): OfflinePosRecord {
  return {
    id: 'local-1', scopeKey: 'org-1:user-1:branch-1:pos', status: 'syncing',
    createdAtUtc: new Date(0).toISOString(), updatedAtUtc: new Date(0).toISOString(),
    payload: {
      orderRequest: {
        idempotencyKey: 'order-key-stable', channel: 'Takeaway', customerName: null, customerPhone: null,
        tableLabel: null, diningTableId: null, items: [{ productId: 'product-1', variantId: null, quantity: 1, modifierOptionIds: [] }],
      },
      cashAmountReceived: 100, registerId: 'register-1', paymentIdempotencyKey: 'payment-key-stable',
      estimatedSubtotal: 100, estimatedCurrencyCode: 'INR',
      stage: 'queued', orderId: null, orderNumber: null, lastError: null,
    },
  };
}
function writer(): OfflinePosOutboxWriter & { saves: Array<{status:string;orderId:string|null}> } {
  const saves:Array<{status:string;orderId:string|null}> = [];
  return { saves, async save(_scope, saved, status) { saves.push({status,orderId:saved.payload.orderId}); } };
}
function api(overrides:Partial<OfflinePosSyncApi> = {}): OfflinePosSyncApi & { calls: string[] } {
  const calls:string[] = [];
  return {
    calls,
    async createOrder(_branchId, request) { calls.push('create:'+request.idempotencyKey); return {id:'server-order-1',orderNumber:'ORD-1',status:'Placed',subtotal:100,grandTotal:100,currencyCode:'INR',payments:[]}; },
    async getOrder(_id) { calls.push('get:server-order-1'); return {id:'server-order-1',orderNumber:'ORD-1',status:'Confirmed',subtotal:100,grandTotal:100,currencyCode:'INR',payments:[]}; },
    async confirmOrder(id) { calls.push('confirm:'+id); return {id,orderNumber:'ORD-1',status:'Confirmed',grandTotal:100,payments:[]}; },
    async recordCash(_id, request) { calls.push('cash:'+request.idempotencyKey+':'+request.registerId); return {id:'payment-1',status:'Captured',amount:request.amount}; },
    ...overrides,
  };
}

describe('offline POS synchronization', () => {
  it('reuses stable order and payment idempotency keys and confirms cash only once', async () => {
    const saved = writer();
    const adapter = api();
    const result = await synchronizeOfflinePosOrder(scope, record(), saved, adapter, 'tab-owner');
    expect(result.status).toBe('completed');
    expect(adapter.calls).toContain('create:order-key-stable');
    expect(adapter.calls).toContain('cash:payment-key-stable:register-1');
    expect(saved.saves.map(item=>item.status)).toEqual(['syncing','syncing','completed']);
  });

  it('pauses before Kitchen confirmation when the server subtotal changed and resumes only after explicit acceptance', async () => {
    const saved = writer();
    const initial = record();
    const createdRecord = {
      ...initial,
      payload: { ...initial.payload, stage: 'created' as const, orderId: 'server-order-1' },
    };
    const changedPriceApi = api({
      async getOrder(id) {
        return { id, status: 'Placed', subtotal: 115, grandTotal: 126.5, currencyCode: 'INR', payments: [] };
      },
    });

    const review = await synchronizeOfflinePosOrder(scope, createdRecord, saved, changedPriceApi, 'tab-owner');
    expect(review.status).toBe('needs-attention');
    expect(review.record.payload.serverSubtotal).toBe(115);
    expect(review.record.payload.serverCurrencyCode).toBe('INR');
    expect(changedPriceApi.calls.some(call => call.startsWith('confirm:'))).toBe(false);
    expect(changedPriceApi.calls.some(call => call.startsWith('cash:'))).toBe(false);

    const acceptedRecord = {
      ...review.record,
      payload: {
        ...review.record.payload,
        acceptedServerSubtotal: 115,
        acceptedServerCurrencyCode: 'INR',
      },
    };
    const accepted = await synchronizeOfflinePosOrder(
      scope, acceptedRecord, saved,
      api({
        async getOrder(id) {
          return { id, status: 'Placed', subtotal: 115, grandTotal: 126.5, currencyCode: 'INR', payments: [] };
        },
      }),
      'tab-owner',
    );
    expect(accepted.status).toBe('completed');
  });

  it('stops for operator review when the server returns an unknown order state', async () => {
    const saved = writer();
    const initial = record();
    const createdRecord = {
      ...initial,
      payload: { ...initial.payload, stage: 'created' as const, orderId: 'server-order-1' },
    };
    const adapter = api({
      async getOrder(id) { return { id, status: 'Draft', grandTotal: 100, payments: [] }; },
    });
    const result = await synchronizeOfflinePosOrder(scope, createdRecord, saved, adapter, 'tab-owner');
    expect(result.status).toBe('needs-attention');
    expect(result.message).toContain('not in a state');
    expect(adapter.calls).toContain('get:server-order-1');
    expect(adapter.calls.some(call => call.startsWith('confirm:'))).toBe(false);
    expect(adapter.calls.some(call => call.startsWith('cash:'))).toBe(false);
  });

  it('does not create a second order if the create response was lost and retry is required', async () => {
    const saved = writer();
    const first = api({ async createOrder(_branchId, request) {
      expect(request.idempotencyKey).toBe('order-key-stable');
      throw new Error('network timeout after server commit');
    }});
    const pending = await synchronizeOfflinePosOrder(scope, record(), saved, first, 'tab-owner');
    expect(pending.status).toBe('queued');
    const retryRecord = { ...record(), payload: { ...record().payload, lastError: pending.message } };
    const second = api();
    const result = await synchronizeOfflinePosOrder(scope, retryRecord, saved, second, 'tab-owner');
    expect(result.status).toBe('completed');
    expect(second.calls.filter(call=>call.startsWith('create:'))).toHaveLength(1);
    expect(second.calls.find(call=>call.startsWith('create:'))).toBe('create:order-key-stable');
  });

  it('requires operator review when the server rejects offline cash above the outstanding balance', async () => {
    const saved = writer();
    const adapter = api({
      async getOrder(id) { return {id,status:'Confirmed',grandTotal:75,payments:[]}; },
      async recordCash(_id, request) {
        adapter.calls.push('cash-rejected:'+request.idempotencyKey);
        throw Object.assign(new Error('The requested payment exceeds the selected outstanding balance.'), { status: 409 });
      },
    });
    const result = await synchronizeOfflinePosOrder(scope, record(), saved, adapter, 'tab-owner');
    expect(result.status).toBe('needs-attention');
    expect(adapter.calls).toContain('cash-rejected:payment-key-stable');
  });

  it('replays the same cash key after the first response is lost even if the balance is now lower', async () => {
    const saved = writer();
    let attempts = 0;
    const adapter = api({
      async getOrder(id) {
        return {
          id, status:'Confirmed', grandTotal:100,
          payments: attempts > 0 ? [{id:'payment-1',amount:100,status:'Captured'}] : [],
        };
      },
      async recordCash(_id, request) {
        attempts += 1;
        expect(request.idempotencyKey).toBe('payment-key-stable');
        if (attempts === 1) throw new Error('network timeout after server commit');
        return {id:'payment-1',status:'Captured',amount:request.amount};
      },
    });
    const first = await synchronizeOfflinePosOrder(scope, record(), saved, adapter, 'tab-owner');
    expect(first.status).toBe('queued');
    const retry = await synchronizeOfflinePosOrder(
      scope, first.record, saved, adapter, 'tab-owner',
    );
    expect(retry.status).toBe('completed');
    expect(attempts).toBe(2);
  });

  it('retains the original register and payment key for an idempotent retry', async () => {
    const saved = writer();
    const adapter = api({ async recordCash(_id, request) {
      expect(request.registerId).toBe('register-1');
      expect(request.idempotencyKey).toBe('payment-key-stable');
      return {id:'payment-1',status:'Captured',amount:request.amount};
    }});
    const result = await synchronizeOfflinePosOrder(scope, record(), saved, adapter, 'tab-owner');
    expect(result.status).toBe('completed');
  });
});
