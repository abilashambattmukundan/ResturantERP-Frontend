import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { hrmsAdminService, hrmsService } from './hrms-api';
vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
describe('HRMS API service', () => {
  beforeEach(() => vi.clearAllMocks());
  it('scopes employee search to the selected HRMS branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await hrmsService.employees('branch-1', 'Maya');
    expect(api.get).toHaveBeenCalledWith('/hrms/employees', { params: { branchId: 'branch-1', search: 'Maya' } });
  });

  it('passes the selected branch when resolving the employee profile', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { id: 'employee-1' } } as never);
    await hrmsService.myProfile('branch-1');
    expect(api.get).toHaveBeenCalledWith('/hrms/my/profile', { params: { branchId: 'branch-1' } });
  });

  it('loads salary structures for the selected branch and employee filter', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await hrmsAdminService.salaryStructures('branch-1', 'employee-1');
    expect(api.get).toHaveBeenCalledWith('/hrms/salary-structures', { params: { branchId: 'branch-1', employeeId: 'employee-1' } });
  });

  it('uses the employee self-service leave balance route without an employee ID', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await hrmsService.myLeaveBalances('branch-1', 2026);
    expect(api.get).toHaveBeenCalledWith('/hrms/my/leave-balances', { params: { branchId: 'branch-1', year: 2026 } });
  });
});