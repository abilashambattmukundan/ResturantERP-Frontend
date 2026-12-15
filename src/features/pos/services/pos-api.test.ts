import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { posOrderService } from './pos-api';
vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));
describe('POS register API', () => {
 beforeEach(() => vi.clearAllMocks());
 it('lists registers scoped to the selected branch', async () => {
  vi.mocked(api.get).mockResolvedValue({data:[]} as never);
  await posOrderService.listRegisters('branch-1');
  expect(api.get).toHaveBeenCalledWith('/branches/branch-1/pos/cashier-session/registers');
 });
 it('creates and deactivates registers using manager endpoints', async () => {
  vi.mocked(api.post).mockResolvedValue({data:{id:'register-1'}} as never);
  await posOrderService.createRegister('branch-1',{code:'COUNTER-2',name:'Second counter'});
  await posOrderService.deactivateRegister('branch-1','register-1');
  expect(api.post).toHaveBeenNthCalledWith(1,'/branches/branch-1/pos/cashier-session/registers',{code:'COUNTER-2',name:'Second counter'});
  expect(api.post).toHaveBeenNthCalledWith(2,'/branches/branch-1/pos/cashier-session/registers/register-1/deactivate');
 });
 it('routes POS payments and refund lifecycle to branch-scoped endpoints', async () => {
  vi.mocked(api.post).mockResolvedValue({data:{id:'payment-1'}} as never);
  await posOrderService.startPosPayment('branch-1','order-1',{method:'Cash',idempotencyKey:'pay-key',registerId:'register-2'});
  await posOrderService.requestRefund('branch-1','payment-1',{amount:10,reason:'Duplicate',idempotencyKey:'refund-key'});
  await posOrderService.decideRefund('branch-1','payment-1','refund-1','approve',{reason:'Reviewed'});
  await posOrderService.settleRefund('branch-1','payment-1','refund-1','cash',{idempotencyKey:'settle-key',registerId:'register-2'});
  await posOrderService.reconcileRefund('branch-1','payment-1','refund-1');
  expect(api.post).toHaveBeenNthCalledWith(1,'/branches/branch-1/pos/cashier-session/orders/order-1/payments',
   {method:'Cash',idempotencyKey:'pay-key',registerId:'register-2'});
  expect(api.post).toHaveBeenNthCalledWith(2,'/branches/branch-1/pos/cashier-session/payments/payment-1/refund-requests',
   {amount:10,reason:'Duplicate',idempotencyKey:'refund-key'});
  expect(api.post).toHaveBeenNthCalledWith(3,'/branches/branch-1/pos/cashier-session/payments/payment-1/refund-requests/refund-1/approve',
   {reason:'Reviewed'});
  expect(api.post).toHaveBeenNthCalledWith(4,'/branches/branch-1/pos/cashier-session/payments/payment-1/refund-requests/refund-1/settle-cash',
   {idempotencyKey:'settle-key',registerId:'register-2'});
  expect(api.post).toHaveBeenNthCalledWith(5,'/branches/branch-1/pos/cashier-session/payments/payment-1/refund-requests/refund-1/reconcile-provider',{});
 });

});
