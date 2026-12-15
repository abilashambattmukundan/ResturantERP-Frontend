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
});
