import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from '../../../lib/api';
import { hrmsAdminService, hrmsAttendanceSecurityService, hrmsPaymentService, hrmsRecruitmentService, hrmsService } from './hrms-api';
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

  it('uses the managed-auth HRMS device, PIN and QR challenge routes', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'device-1', credential: 'one-time-secret', credentialShownOnce: true } } as never);
    vi.mocked(api.put).mockResolvedValue({ data: {} } as never);
    vi.mocked(api.delete).mockResolvedValue({ data: {} } as never);

    await hrmsAttendanceSecurityService.devices('branch-1');
    await hrmsAttendanceSecurityService.enrollDevice('branch-1', 'Front kiosk');
    await hrmsAttendanceSecurityService.rotateDevice('branch-1', 'device-1');
    await hrmsAttendanceSecurityService.revokeDevice('branch-1', 'device-1');
    await hrmsAttendanceSecurityService.resetEmployeePin('branch-1', 'employee-1', '123456');
    await hrmsAttendanceSecurityService.issueQrChallenge('branch-1', 'device-1');
    await hrmsAttendanceSecurityService.setMyPin('branch-1', '123456');
    await hrmsAttendanceSecurityService.verifyMyPin('branch-1', '123456');

    expect(api.get).toHaveBeenCalledWith('/hrms/attendance/devices', { params: { branchId: 'branch-1' } });
    expect(api.post).toHaveBeenCalledWith('/hrms/attendance/devices', { name: 'Front kiosk' }, { params: { branchId: 'branch-1' } });
    expect(api.post).toHaveBeenCalledWith('/hrms/attendance/devices/device-1/rotate', {}, { params: { branchId: 'branch-1' } });
    expect(api.delete).toHaveBeenCalledWith('/hrms/attendance/devices/device-1', { params: { branchId: 'branch-1' } });
    expect(api.post).toHaveBeenCalledWith('/hrms/attendance/employees/employee-1/pin/reset', { pin: '123456' }, { params: { branchId: 'branch-1' } });
    expect(api.post).toHaveBeenCalledWith('/hrms/my/attendance/qr-challenges', { deviceId: 'device-1' }, { params: { branchId: 'branch-1' } });
    expect(api.put).toHaveBeenCalledWith('/hrms/my/attendance-pin', { pin: '123456', currentPin: null }, { params: { branchId: 'branch-1' } });
    expect(api.post).toHaveBeenCalledWith('/hrms/my/attendance-pin/verify', { pin: '123456' }, { params: { branchId: 'branch-1' } });
  });

  it('sends a fresh GPS payload and idempotency key with branch attendance punches', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { id: 'attendance-1' } } as never);
    const location = {
      latitude: 11.25, longitude: 75.78, accuracyMeters: 18,
      capturedAtUtc: '2026-12-18T09:00:00Z',
    };
    await hrmsAdminService.punchIn('branch-1', location, 'punch-event-1');
    await hrmsAdminService.punchOut('branch-1', undefined, 'punch-event-2');
    expect(api.post).toHaveBeenNthCalledWith(1, '/hrms/attendance/punch-in', location, {
      params: { branchId: 'branch-1' }, headers: { 'Idempotency-Key': 'punch-event-1' },
    });
    expect(api.post).toHaveBeenNthCalledWith(2, '/hrms/attendance/punch-out', {}, {
      params: { branchId: 'branch-1' }, headers: { 'Idempotency-Key': 'punch-event-2' },
    });
  });

  it('checks the branch attendance geofence requirement before requesting location', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { branchId: 'branch-1', required: true } } as never);
    await hrmsAttendanceSecurityService.locationRequirement('branch-1');
    expect(api.get).toHaveBeenCalledWith('/hrms/attendance/location-requirement', { params: { branchId: 'branch-1' } });
  });

  it('uses branch-scoped attendance location policy routes', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { branchId: 'branch-1', configured: false, isEnabled: false } } as never);
    vi.mocked(api.put).mockResolvedValue({ data: { branchId: 'branch-1', configured: true, isEnabled: true } } as never);
    const saved = { latitude: 11.25, longitude: 75.78, radiusMeters: 150, maximumAccuracyMeters: 50, isEnabled: true };
    await hrmsAttendanceSecurityService.locationPolicy('branch-1');
    await hrmsAttendanceSecurityService.saveLocationPolicy('branch-1', saved);
    expect(api.get).toHaveBeenCalledWith('/hrms/attendance/location-policy', { params: { branchId: 'branch-1' } });
    expect(api.put).toHaveBeenCalledWith('/hrms/attendance/location-policy', saved, { params: { branchId: 'branch-1' } });
  });

  it('uses the idempotency header for offline attendance batch synchronization', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: [{ eventId: 'event-1', outcome: 'accepted' }] } as never);
    const events = [{
      eventId: 'event-1', action: 'punch-in' as const, capturedAtUtc: '2026-12-18T09:00:00Z',
      timezoneOffsetMinutes: 330,
    }];
    await hrmsAttendanceSecurityService.syncOfflineBatch('branch-1', events, 'batch-key-1');
    expect(api.post).toHaveBeenCalledWith('/hrms/attendance/sync', { events }, {
      params: { branchId: 'branch-1' }, headers: { 'Idempotency-Key': 'batch-key-1' },
    });
  });

  it('uses employee-owned and HR-manager attendance correction request routes', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: [] } as never);
    vi.mocked(api.post).mockResolvedValue({ data: {} } as never);
    await hrmsAttendanceSecurityService.myCorrectionRequests('branch-1');
    await hrmsAttendanceSecurityService.createMyCorrectionRequest('branch-1', {
      attendanceId: 'attendance-1', status: 'Present',
      punchInUtc: '2026-12-18T03:30:00Z', punchOutUtc: null, reason: 'Forgot to punch in',
    });
    await hrmsAttendanceSecurityService.cancelMyCorrectionRequest('branch-1', 'request-1');
    await hrmsAttendanceSecurityService.correctionRequests('branch-1', 'pending');
    await hrmsAttendanceSecurityService.approveCorrectionRequest('branch-1', 'request-1', 'Verified');
    await hrmsAttendanceSecurityService.rejectCorrectionRequest('branch-1', 'request-2', 'Not supported');

    expect(api.get).toHaveBeenCalledWith('/hrms/my/attendance-correction-requests', { params: { branchId: 'branch-1' } });
    expect(api.post).toHaveBeenCalledWith('/hrms/my/attendance-correction-requests', {
      attendanceId: 'attendance-1', status: 'Present',
      punchInUtc: '2026-12-18T03:30:00Z', punchOutUtc: null, reason: 'Forgot to punch in',
    }, { params: { branchId: 'branch-1' } });
    expect(api.post).toHaveBeenCalledWith('/hrms/attendance-correction-requests/request-1/approve', { note: 'Verified' }, { params: { branchId: 'branch-1' } });
  });

});