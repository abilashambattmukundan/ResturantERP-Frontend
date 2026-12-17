import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { hrmsAdminService, hrmsPaymentService, hrmsRecruitmentService, hrmsService } from './hrms-api';
vi.mock('../../../lib/api', () => ({ api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
describe('HRMS API service', () => {
  beforeEach(() => vi.clearAllMocks());
  it('scopes employee search to the selected HRMS branch', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await hrmsService.employees('branch-1', 'Maya');
    expect(api.get).toHaveBeenCalledWith('/hrms/employees', { params: { branchId: 'branch-1', search: 'Maya' } });
  });

  it('loads only branch-scoped RestaurantERP accounts eligible for HRMS linking', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await hrmsAdminService.employeeAccounts('branch-1');
    expect(api.get).toHaveBeenCalledWith('/hrms/employee-accounts', { params: { branchId: 'branch-1' } });
  });

  it('links an HRMS employee to a RestaurantERP membership ID', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { hasLinkedAccount: true } } as never);
    await hrmsAdminService.linkEmployeeUser('branch-1', 'employee-1', { userId: 'user-1' });
    expect(api.post).toHaveBeenCalledWith('/hrms/employees/employee-1/link-user', { userId: 'user-1' }, { params: { branchId: 'branch-1' } });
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

  it('uses the documented overtime queue and approval routes', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never);
    await hrmsAdminService.overtime('branch-1', '2026-12-01', '2026-12-13');
    await hrmsAdminService.approveOvertime('branch-1', 'attendance-1', 'Approved');
    expect(api.get).toHaveBeenCalledWith('/hrms/overtime', { params: { branchId: 'branch-1', from: '2026-12-01', to: '2026-12-13' } });
    expect(api.post).toHaveBeenCalledWith('/hrms/attendance/attendance-1/overtime/approve', { note: 'Approved' }, { params: { branchId: 'branch-1' } });
  });

  it('uses the onboarding task and candidate conversion contracts', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never);
    await hrmsRecruitmentService.createOnboardingTask('branch-1', { employeeId: 'employee-1', title: 'ID verification' });
    await hrmsRecruitmentService.convertCandidate('branch-1', 'candidate-1', { employeeCode: 'EMP-1', joiningDate: '2026-12-15' });
    expect(api.post).toHaveBeenNthCalledWith(1, '/hrms/onboarding-tasks', { employeeId: 'employee-1', title: 'ID verification' }, { params: { branchId: 'branch-1' } });
    expect(api.post).toHaveBeenNthCalledWith(2, '/hrms/candidates/candidate-1/convert-to-employee', { employeeCode: 'EMP-1', joiningDate: '2026-12-15' }, { params: { branchId: 'branch-1' } });
  });

  it('submits beneficiary bank details only to the branch-scoped RazorpayX API', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { payoutAccountConfigured: true } } as never);
    const body = { accountHolderName: 'Maya Nair', accountNumber: '1234567890', ifsc: 'ABCD0123456' };
    await hrmsPaymentService.setPayoutAccount('branch-1', 'employee-1', body);
    expect(api.post).toHaveBeenCalledWith('/hrms/employees/employee-1/payout-account', body, { params: { branchId: 'branch-1' } });
  });

  it('uses the employee self-service leave balance route without an employee ID', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    await hrmsService.myLeaveBalances('branch-1', 2026);
    expect(api.get).toHaveBeenCalledWith('/hrms/my/leave-balances', { params: { branchId: 'branch-1', year: 2026 } });
  });
});