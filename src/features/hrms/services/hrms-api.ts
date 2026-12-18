import { api } from '../../../lib/api';

export type HrmsEmployee = { id: string; employeeCode: string; firstName: string; lastName: string; status: string; departmentName?: string; designationName?: string; hasLinkedAccount?: boolean };
export type HrmsEmployeeAccount = { userId: string; email: string; displayName: string; role: string };

export const hrmsService = {
  myProfile: async (branchId: string) => (await api.get('/hrms/my/profile', { params: { branchId } })).data,
  leaveTypes: async (branchId:string) => (await api.get('/hrms/leave-types',{params:{branchId}})).data,
  myLeaveBalances: async (branchId:string, year?:number) => (await api.get('/hrms/my/leave-balances',{params:{branchId,year}})).data,
  branches: async () => (await api.get('/hrms/branches')).data,
  access: async (branchId: string) => (await api.get('/hrms/access', { params: { branchId } })).data,
  overview: async (branchId: string) => (await api.get('/hrms/overview', { params: { branchId } })).data,
  employees: async (branchId: string, search?: string) => (await api.get<HrmsEmployee[]>('/hrms/employees', { params: { branchId, search } })).data,
  employee: async (branchId: string, employeeId: string) => (await api.get('/hrms/employees/' + employeeId, { params: { branchId } })).data,
  attendance: async (branchId: string, from: string, to: string) => (await api.get('/hrms/my/attendance', { params: { branchId, from, to } })).data,
  shifts: async (branchId: string, from: string, to: string) => (await api.get('/hrms/my/shifts', { params: { branchId, from, to } })).data,
  leaveRequests: async (branchId: string) => (await api.get('/hrms/my/leave-requests', { params: { branchId } })).data,
  payroll: async (branchId: string) => (await api.get('/hrms/payroll-runs', { params: { branchId } })).data,
};

export const hrmsAdminService = {
  leaveBalances: async (branchId:string,employeeId:string,year?:number) => (await api.get('/hrms/leave-balances/'+employeeId,{params:{branchId,year}})).data,
  departments: async (branchId:string) => (await api.get('/hrms/departments',{params:{branchId}})).data,
  createDepartment: async (branchId:string, body:unknown) => (await api.post('/hrms/departments',body,{params:{branchId}})).data,
  updateDepartment: async (branchId:string, id:string, body:unknown) => (await api.put('/hrms/departments/'+id,body,{params:{branchId}})).data,
  setDepartmentStatus: async (branchId:string, id:string, isActive:boolean) => (await api.patch('/hrms/departments/'+id+'/status',{isActive},{params:{branchId}})).data,
  designations: async (branchId:string) => (await api.get('/hrms/designations',{params:{branchId}})).data,
  createDesignation: async (branchId:string, body:unknown) => (await api.post('/hrms/designations',body,{params:{branchId}})).data,
  updateDesignation: async (branchId:string, id:string, body:unknown) => (await api.put('/hrms/designations/'+id,body,{params:{branchId}})).data,
  setDesignationStatus: async (branchId:string, id:string, isActive:boolean) => (await api.patch('/hrms/designations/'+id+'/status',{isActive},{params:{branchId}})).data,
  createEmployee: async (branchId:string, body:unknown) => (await api.post('/hrms/employees',body,{params:{branchId}})).data,
  employeeAccounts: async (branchId:string): Promise<HrmsEmployeeAccount[]> => (await api.get<HrmsEmployeeAccount[]>('/hrms/employee-accounts',{params:{branchId}})).data,
  updateEmployee: async (branchId:string, employeeId:string, body:unknown) => (await api.put('/hrms/employees/'+employeeId,body,{params:{branchId}})).data,
  linkEmployeeUser: async (branchId:string, employeeId:string, body:{userId:string}) => (await api.post('/hrms/employees/'+employeeId+'/link-user',body,{params:{branchId}})).data,
  setEmployeeStatus: async (branchId:string, employeeId:string, status:string, effectiveDate?:string) => (await api.patch('/hrms/employees/'+employeeId+'/status',{status,effectiveDate},{params:{branchId}})).data,
  branchAttendance: async (branchId:string, date:string) => (await api.get('/hrms/attendance',{params:{branchId,date}})).data,
  punchIn: async (branchId: string, location?: HrmsAttendanceLocationSample, idempotencyKey?: string) =>
    (await api.post('/hrms/attendance/punch-in', location ?? {}, {
      params: { branchId }, ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
    })).data,
  punchOut: async (branchId: string, location?: HrmsAttendanceLocationSample, idempotencyKey?: string) =>
    (await api.post('/hrms/attendance/punch-out', location ?? {}, {
      params: { branchId }, ...(idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : {}),
    })).data,
  manualAttendance: async (branchId:string, body:unknown) => (await api.post('/hrms/attendance/manual',body,{params:{branchId}})).data,
  markAbsent: async (branchId:string, workDate:string) => (await api.post('/hrms/attendance/mark-absent',{workDate},{params:{branchId}})).data,
  correctAttendance: async (branchId:string, attendanceId:string, body:unknown) => (await api.post('/hrms/attendance/'+attendanceId+'/correct',body,{params:{branchId}})).data,
  overtime: async (branchId:string, from:string, to:string) => (await api.get('/hrms/overtime',{params:{branchId,from,to}})).data,
  approveOvertime: async (branchId:string, attendanceId:string, note?:string) => (await api.post('/hrms/attendance/'+attendanceId+'/overtime/approve',{note},{params:{branchId}})).data,
  rejectOvertime: async (branchId:string, attendanceId:string, note?:string) => (await api.post('/hrms/attendance/'+attendanceId+'/overtime/reject',{note},{params:{branchId}})).data,
  attendanceReport: async (branchId:string, from:string, to:string) => (await api.get('/hrms/reports/attendance',{params:{branchId,from,to}})).data,
  shifts: async (branchId:string) => (await api.get('/hrms/shifts',{params:{branchId}})).data,
  createShift: async (branchId:string, body:unknown) => (await api.post('/hrms/shifts',body,{params:{branchId}})).data,
  shiftAssignments: async (branchId:string, from:string, to:string) => (await api.get('/hrms/shift-assignments',{params:{branchId,from,to}})).data,
  assignShift: async (branchId:string, body:unknown) => (await api.post('/hrms/shift-assignments',body,{params:{branchId}})).data,
  leaveTypes: async (branchId:string) => (await api.get('/hrms/leave-types',{params:{branchId}})).data,
  leaveRequests: async (branchId:string) => (await api.get('/hrms/leave-requests',{params:{branchId}})).data,
  createLeaveRequest: async (branchId:string, body:unknown) => (await api.post('/hrms/leave-requests',body,{params:{branchId}})).data,
  approveLeave: async (branchId:string, id:string, note?:string) => (await api.post('/hrms/leave-requests/'+id+'/approve',{note},{params:{branchId}})).data,
  rejectLeave: async (branchId:string, id:string, note?:string) => (await api.post('/hrms/leave-requests/'+id+'/reject',{note},{params:{branchId}})).data,
  salaryStructures: async (branchId:string, employeeId?:string) => (await api.get('/hrms/salary-structures',{params:{branchId,employeeId}})).data,
  createSalaryStructure: async (branchId:string, body:unknown) => (await api.post('/hrms/salary-structures',body,{params:{branchId}})).data,
  closeSalaryStructure: async (branchId:string, id:string, effectiveTo:string) => (await api.put('/hrms/salary-structures/'+id+'/end-date',{effectiveTo},{params:{branchId}})).data,
  payrollRuns: async (branchId:string) => (await api.get('/hrms/payroll-runs',{params:{branchId}})).data,
  createPayrollRun: async (branchId:string, year:number, month:number) => (await api.post('/hrms/payroll-runs',{year,month},{params:{branchId}})).data,
  calculatePayroll: async (branchId:string, runId:string) => (await api.post('/hrms/payroll-runs/'+runId+'/calculate',{}, {params:{branchId}})).data,
  approvePayroll: async (branchId:string, runId:string) => (await api.post('/hrms/payroll-runs/'+runId+'/approve',{}, {params:{branchId}})).data,
  employeePayments: async (branchId:string, payrollRunId?:string) => (await api.get('/hrms/employee-payments',{params:{branchId,payrollRunId}})).data,
};


export type HrmsAttendanceDevice = {
  id: string;
  name: string;
  status: string;
  createdAtUtc: string;
  lastRotatedAtUtc: string;
  revokedAtUtc?: string | null;
};

export type HrmsAttendanceCorrectionRequest = {
  id: string;
  attendanceId: string;
  requestedStatus: string;
  requestedPunchInUtc?: string | null;
  requestedPunchOutUtc?: string | null;
  reason: string;
  status: string;
  decisionNote?: string | null;
  requestedAtUtc: string;
  decidedAtUtc?: string | null;
  employeeCode?: string;
  firstName?: string;
  lastName?: string;
};

export type HrmsAttendanceLocationPolicy = {
  branchId: string;
  configured: boolean;
  latitude?: number | null;
  longitude?: number | null;
  radiusMeters?: number | null;
  maximumAccuracyMeters?: number | null;
  isEnabled: boolean;
  version?: number;
  updatedAtUtc?: string;
};
export type HrmsAttendanceOfflineSyncEvent = {
  eventId: string;
  action: 'punch-in' | 'punch-out';
  capturedAtUtc: string;
  timezoneOffsetMinutes: number;
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  locationCapturedAtUtc?: string | null;
};
export type HrmsAttendanceOfflineSyncOutcome = {
  eventId: string;
  outcome: string;
  code?: string | null;
  message?: string | null;
};
export type HrmsAttendanceOfflineSyncResponse = {
  branchId: string;
  processedAtUtc: string;
  outcomes: HrmsAttendanceOfflineSyncOutcome[];
  accepted: number;
  rejected: number;
  conflicts: number;
};
export type HrmsAttendanceLocationSample = {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  capturedAtUtc: string;
};

export const hrmsAttendanceSecurityService = {
  locationRequirement: async (branchId: string) =>
    (await api.get<{ branchId: string; required: boolean }>('/hrms/attendance/location-requirement', { params: { branchId } })).data,
  locationPolicy: async (branchId: string) =>
    (await api.get<HrmsAttendanceLocationPolicy>('/hrms/attendance/location-policy', { params: { branchId } })).data,
  saveLocationPolicy: async (branchId: string, body: {
    latitude: number; longitude: number; radiusMeters: number; maximumAccuracyMeters: number; isEnabled: boolean;
  }) => (await api.put<HrmsAttendanceLocationPolicy>('/hrms/attendance/location-policy', body, { params: { branchId } })).data,
  syncOfflineBatch: async (branchId: string, events: HrmsAttendanceOfflineSyncEvent[], idempotencyKey: string) =>
    (await api.post<HrmsAttendanceOfflineSyncResponse>('/hrms/attendance/sync', { events }, {
      params: { branchId }, headers: { 'Idempotency-Key': idempotencyKey },
    })).data,
  devices: async (branchId: string) =>
    (await api.get<HrmsAttendanceDevice[]>('/hrms/attendance/devices', { params: { branchId } })).data,
  enrollDevice: async (branchId: string, name: string) =>
    (await api.post<{ id: string; credential: string; credentialShownOnce: boolean }>('/hrms/attendance/devices', { name }, { params: { branchId } })).data,
  rotateDevice: async (branchId: string, deviceId: string) =>
    (await api.post<{ id: string; credential: string; credentialShownOnce: boolean }>('/hrms/attendance/devices/' + deviceId + '/rotate', {}, { params: { branchId } })).data,
  revokeDevice: async (branchId: string, deviceId: string) =>
    (await api.delete('/hrms/attendance/devices/' + deviceId, { params: { branchId } })).data,
  resetEmployeePin: async (branchId: string, employeeId: string, pin: string) =>
    (await api.post('/hrms/attendance/employees/' + employeeId + '/pin/reset', { pin }, { params: { branchId } })).data,
  issueQrChallenge: async (branchId: string, deviceId: string) =>
    (await api.post<{ id: string; token: string; expiresAtUtc: string; deviceId: string }>('/hrms/my/attendance/qr-challenges', { deviceId }, { params: { branchId } })).data,
  setMyPin: async (branchId: string, pin: string, currentPin?: string) =>
    (await api.put('/hrms/my/attendance-pin', { pin, currentPin: currentPin || null }, { params: { branchId } })).data,
  verifyMyPin: async (branchId: string, pin: string) =>
    (await api.post<{ verified: boolean; verifiedAtUtc: string }>('/hrms/my/attendance-pin/verify', { pin }, { params: { branchId } })).data,
  myCorrectionRequests: async (branchId: string) =>
    (await api.get<HrmsAttendanceCorrectionRequest[]>('/hrms/my/attendance-correction-requests', { params: { branchId } })).data,
  createMyCorrectionRequest: async (branchId: string, body: {
    attendanceId: string; status: string; punchInUtc: string | null; punchOutUtc: string | null; reason: string;
  }) => (await api.post('/hrms/my/attendance-correction-requests', body, { params: { branchId } })).data,
  cancelMyCorrectionRequest: async (branchId: string, requestId: string) =>
    (await api.post('/hrms/my/attendance-correction-requests/' + requestId + '/cancel', {}, { params: { branchId } })).data,
  correctionRequests: async (branchId: string, status = 'pending') =>
    (await api.get<HrmsAttendanceCorrectionRequest[]>('/hrms/attendance-correction-requests', { params: { branchId, status } })).data,
  approveCorrectionRequest: async (branchId: string, requestId: string, note?: string) =>
    (await api.post('/hrms/attendance-correction-requests/' + requestId + '/approve', { note: note || null }, { params: { branchId } })).data,
  rejectCorrectionRequest: async (branchId: string, requestId: string, note?: string) =>
    (await api.post('/hrms/attendance-correction-requests/' + requestId + '/reject', { note: note || null }, { params: { branchId } })).data,
};

export const hrmsRecruitmentService={
  candidates:async(branchId:string)=>(await api.get('/hrms/candidates',{params:{branchId}})).data,
  createCandidate:async(branchId:string,body:unknown)=>(await api.post('/hrms/candidates',body,{params:{branchId}})).data,
  setCandidateStatus:async(branchId:string,id:string,status:string)=>(await api.patch('/hrms/candidates/'+id+'/status',{status},{params:{branchId}})).data,
  interviews:async(branchId:string)=>(await api.get('/hrms/interviews',{params:{branchId}})).data,
  createInterview:async(branchId:string,body:unknown)=>(await api.post('/hrms/interviews',body,{params:{branchId}})).data,
  completeInterview:async(branchId:string,id:string,body:unknown)=>(await api.post('/hrms/interviews/'+id+'/complete',body,{params:{branchId}})).data,
  cancelInterview:async(branchId:string,id:string)=>(await api.post('/hrms/interviews/'+id+'/cancel',{}, {params:{branchId}})).data,
  offers:async(branchId:string)=>(await api.get('/hrms/offers',{params:{branchId}})).data,
  createOffer:async(branchId:string,body:unknown)=>(await api.post('/hrms/offers',body,{params:{branchId}})).data,
  sendOffer:async(branchId:string,id:string)=>(await api.post('/hrms/offers/'+id+'/send',{}, {params:{branchId}})).data,
  acceptOffer:async(branchId:string,id:string)=>(await api.post('/hrms/offers/'+id+'/accept',{}, {params:{branchId}})).data,
  declineOffer:async(branchId:string,id:string)=>(await api.post('/hrms/offers/'+id+'/decline',{}, {params:{branchId}})).data,
  onboardingTasks:async(branchId:string)=>(await api.get('/hrms/onboarding-tasks',{params:{branchId}})).data,
  createOnboardingTask:async(branchId:string,body:unknown)=>(await api.post('/hrms/onboarding-tasks',body,{params:{branchId}})).data,
  completeOnboardingTask:async(branchId:string,id:string)=>(await api.post('/hrms/onboarding-tasks/'+id+'/complete',{}, {params:{branchId}})).data,
  convertCandidate:async(branchId:string,id:string,body:unknown)=>(await api.post('/hrms/candidates/'+id+'/convert-to-employee',body,{params:{branchId}})).data,
  requisitions:async(branchId:string)=>(await api.get('/hrms/manpower-requisitions',{params:{branchId}})).data,
  createRequisition:async(branchId:string,body:unknown)=>(await api.post('/hrms/manpower-requisitions',body,{params:{branchId}})).data,
  approveRequisition:async(branchId:string,id:string)=>(await api.post('/hrms/manpower-requisitions/'+id+'/approve',{}, {params:{branchId}})).data,
  rejectRequisition:async(branchId:string,id:string,note:string)=>(await api.post('/hrms/manpower-requisitions/'+id+'/reject',{note},{params:{branchId}})).data,
};

export const hrmsPaymentService={
  payrollPayslips:async(branchId:string,runId:string)=>(await api.get('/hrms/payroll-runs/'+runId+'/payslips',{params:{branchId}})).data,
  payoutAccount:async(branchId:string,employeeId:string)=>(await api.get('/hrms/employees/'+employeeId+'/payout-account',{params:{branchId}})).data,
  setPayoutAccount:async(branchId:string,employeeId:string,body:{accountHolderName:string;accountNumber:string;ifsc:string})=>(await api.post('/hrms/employees/'+employeeId+'/payout-account',body,{params:{branchId}})).data,
  clearPayoutAccount:async(branchId:string,employeeId:string)=>(await api.delete('/hrms/employees/'+employeeId+'/payout-account',{params:{branchId}})).data,
  payments:async(branchId:string,runId?:string)=>(await api.get('/hrms/employee-payments',{params:{branchId,payrollRunId:runId}})).data,
  createPayment:async(branchId:string,body:unknown)=>(await api.post('/hrms/employee-payments',body,{params:{branchId}})).data,
  confirmPayment:async(branchId:string,id:string)=>(await api.post('/hrms/employee-payments/'+id+'/confirm',{}, {params:{branchId}})).data,
  initiatePayout:async(branchId:string,id:string,mode='IMPS')=>(await api.post('/hrms/employee-payments/'+id+'/initiate',{mode},{params:{branchId}})).data,
  fail:async(branchId:string,id:string,reason:string)=>(await api.post('/hrms/employee-payments/'+id+'/fail',{reason},{params:{branchId}})).data,
  retry:async(branchId:string,id:string,reference?:string)=>(await api.post('/hrms/employee-payments/'+id+'/retry',{reference:reference||null},{params:{branchId}})).data,
  reissue:async(branchId:string,id:string,reference?:string)=>(await api.post('/hrms/employee-payments/'+id+'/reissue',{reference:reference||null},{params:{branchId}})).data,
  reverse:async(branchId:string,id:string,reversalReference:string,note?:string)=>(await api.post('/hrms/employee-payments/'+id+'/reverse',{reversalReference,note},{params:{branchId}})).data,

};
