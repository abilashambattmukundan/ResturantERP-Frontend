import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { hrmsService } from './hrms-api';
vi.mock('../../../lib/api', () => ({ api: { get: vi.fn() } }));
describe('HRMS API service', () => {
  beforeEach(() => vi.clearAllMocks());
  it('scopes employee search to the selected HRMS branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await hrmsService.employees('branch-1', 'Maya');
    expect(api.get).toHaveBeenCalledWith('/hrms/employees', { params: { branchId: 'branch-1', search: 'Maya' } });
  });

  it('uses the employee self-service leave balance route without an employee ID', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await hrmsService.myLeaveBalances('branch-1', 2026);
    expect(api.get).toHaveBeenCalledWith('/hrms/my/leave-balances', { params: { branchId: 'branch-1', year: 2026 } });
  });
});