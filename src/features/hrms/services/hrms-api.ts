import { api } from '../../../lib/api';

export type HrmsEmployee = { id: string; employeeCode: string; firstName: string; lastName: string; status: string; departmentName?: string; designationName?: string };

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
  createEmployee: async (branchId:string, body:unknown) => (await api.post('/hrms/employees',body,{params:{branchId}})).data,
  updateEmployee: async (branchId:string, employeeId:string, body:unknown) => (await api.put('/hrms/employees/'+employeeId,body,{params:{branchId}})).data,
  setEmployeeStatus: async (branchId:string, employeeId:string, status:string, effectiveDate?:string) => (await api.patch('/hrms/employees/'+employeeId+'/status',{status,effectiveDate},{params:{branchId}})).data,
  branchAttendance: async (branchId:string, date:string) => (await api.get('/hrms/attendance',{params:{branchId,date}})).data,
  punchIn: async (branchId:string) => (await api.post('/hrms/attendance/punch-in',{}, {params:{branchId}})).data,
  punchOut: async (branchId:string) => (await api.post('/hrms/attendance/punch-out',{}, {params:{branchId}})).data,
  manualAttendance: async (branchId:string, body:unknown) => (await api.post('/hrms/attendance/manual',body,{params:{branchId}})).data,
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

export const hrmsRecruitmentService={
  candidates:async(branchId:string)=>(await api.get('/hrms/candidates',{params:{branchId}})).data,
  createCandidate:async(branchId:string,body:unknown)=>(await api.post('/hrms/candidates',body,{params:{branchId}})).data,
  setCandidateStatus:async(branchId:string,id:string,status:string)=>(await api.patch('/hrms/candidates/'+id+'/status',{status},{params:{branchId}})).data,
  interviews:async(branchId:string)=>(await api.get('/hrms/interviews',{params:{branchId}})).data,
  createInterview:async(branchId:string,body:unknown)=>(await api.post('/hrms/interviews',body,{params:{branchId}})).data,
  completeInterview:async(branchId:string,id:string,body:unknown)=>(await api.post('/hrms/interviews/'+id+'/complete',body,{params:{branchId}})).data,
  offers:async(branchId:string)=>(await api.get('/hrms/offers',{params:{branchId}})).data,
  createOffer:async(branchId:string,body:unknown)=>(await api.post('/hrms/offers',body,{params:{branchId}})).data,
  sendOffer:async(branchId:string,id:string)=>(await api.post('/hrms/offers/'+id+'/send',{}, {params:{branchId}})).data,
  acceptOffer:async(branchId:string,id:string)=>(await api.post('/hrms/offers/'+id+'/accept',{}, {params:{branchId}})).data,
  declineOffer:async(branchId:string,id:string)=>(await api.post('/hrms/offers/'+id+'/decline',{}, {params:{branchId}})).data,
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
