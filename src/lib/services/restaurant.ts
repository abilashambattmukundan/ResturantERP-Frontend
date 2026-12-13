import { api, publicApi } from '../api';
import { endpoints } from '../endpoints';

export type CatalogProduct = { id: string; sku: string; name: string; description?: string; status: string; categoryId?: string; fulfilmentType?: string };
export type OrderSummary = { id: string; orderNumber?: string; status: string; totalAmount?: number; currencyCode?: string; createdAtUtc?: string };
export type KitchenTicket = { id: string; orderId: string; orderNumber: string; productName?: string; quantity?: number; status: string; queuedAtUtc?: string; notes?: string };
export type InventoryBalance = { batchId: string; productId: string; productName: string; batchNumber: string; expiresOn?: string|null; onHand: number; batchStatus: string };
export type Supplier = { id: string; code: string; name: string; isActive: boolean };
export type HrmsEmployee = { id: string; employeeCode: string; firstName: string; lastName: string; status: string; departmentName?: string; designationName?: string };

export const organizationService = {
  current: async () => (await api.get('/organizations/current')).data,
  license: async () => (await api.get('/organizations/current/license')).data,
  branches: async () => (await api.get(endpoints.branches)).data,
  users: async () => (await api.get(endpoints.identity.users)).data,
  createUser: async (body: unknown) => (await api.post(endpoints.identity.users, body)).data,
  updateUserStatus: async (id: string, isActive: boolean) => (await api.patch(endpoints.identity.users + id + '/status', { isActive })).data,
  changeUserRole: async (id: string, body: unknown) => (await api.put(endpoints.identity.users + id + '/role', body)).data,
  replaceUserBranches: async (id: string, branchIds: string[]) => (await api.put(endpoints.identity.users + id + '/branch-access', { branchIds })).data,
};
export const catalogService = {
  categories: async () => (await api.get('/catalog/categories')).data,
  units: async () => (await api.get('/catalog/units')).data,
  taxProfiles: async () => (await api.get('/catalog/tax-profiles')).data,
  products: async (params?: Record<string, unknown>) => (await api.get<CatalogProduct[]>('/catalog/products', { params })).data,
  product: async (id: string) => (await api.get('/catalog/products/' + id)).data,
  createProduct: async (body: unknown) => (await api.post('/catalog/products', body)).data,
  updateProduct: async (id: string, body: unknown) => (await api.put('/catalog/products/' + id, body)).data,
  setProductStatus: async (id: string, status: string) => (await api.patch('/catalog/products/' + id + '/status', { status })).data,
  addPrice: async (id: string, body: unknown) => (await api.post('/catalog/products/' + id + '/prices', body)).data,
  assortment: async (branchId: string) => (await api.get(endpoints.catalog.assortment(branchId))).data,
  batches: async (branchId: string) => (await api.get(endpoints.catalog.batches(branchId))).data,
};
export const orderService = {
  create: async (branchId: string, body: unknown) => (await api.post(endpoints.orders.create(branchId), body)).data,
  get: async (id: string) => (await api.get<OrderSummary>(endpoints.orders.order(id))).data,
  confirm: async (id: string) => (await api.post(endpoints.orders.confirm(id))).data,
  cancel: async (id: string, body?: unknown) => (await api.post(endpoints.orders.cancel(id), body ?? {})).data,
  startPayment: async (id: string, body: unknown) => (await api.post(endpoints.orders.payments(id), body)).data,
};
export const kitchenService = {
  tickets: async (branchId: string) => (await api.get<KitchenTicket[]>(endpoints.kitchen.tickets(branchId))).data,
  setStatus: async (branchId: string, ticketId: string, status: string) => (await api.patch(endpoints.kitchen.status(branchId, ticketId), { status })).data,
};
export const inventoryService = {
  balances: async (branchId: string) => (await api.get<InventoryBalance[]>(endpoints.inventory.balances(branchId))).data,
  adjust: async (branchId: string, body: unknown) => (await api.post(endpoints.inventory.adjustments(branchId), body)).data,
  transfers: async (branchId: string) => (await api.get(endpoints.inventory.transfers(branchId))).data,
  createTransfer: async (branchId: string, body: unknown) => (await api.post(endpoints.inventory.transfers(branchId), body)).data,
  dispatchTransfer: async (branchId: string, transferId: string) => (await api.post(endpoints.inventory.transfers(branchId) + '/' + transferId + '/dispatch')).data,
  receiveTransfer: async (branchId: string, transferId: string, body: unknown) => (await api.post(endpoints.inventory.transfers(branchId) + '/' + transferId + '/receipts', body)).data,
  createStockCount: async (branchId: string, body: unknown) => (await api.post(endpoints.inventory.counts(branchId), body)).data,
  createWaste: async (branchId: string, body: unknown) => (await api.post(endpoints.inventory.waste(branchId), body)).data,
};
export const procurementService = {
  suppliers: async () => (await api.get<Supplier[]>(endpoints.procurement.suppliers)).data,
  createSupplier: async (body: unknown) => (await api.post(endpoints.procurement.suppliers, body)).data,
  purchaseOrders: async (branchId: string) => (await api.get(endpoints.procurement.purchaseOrders(branchId))).data,
  createPurchaseOrder: async (branchId: string, body: unknown) => (await api.post(endpoints.procurement.purchaseOrders(branchId), body)).data,
  submitPurchaseOrder: async (branchId: string, id: string) => (await api.post(endpoints.procurement.purchaseOrders(branchId) + id + '/submit')).data,
  receivePurchaseOrder: async (branchId: string, id: string, body: unknown) => (await api.post(endpoints.procurement.purchaseOrders(branchId) + id + '/receipts', body)).data,
};
export const financeService = {
  invoices: async (branchId: string) => (await api.get(endpoints.accountsPayable.invoices(branchId))).data,
  approveInvoice: async (branchId: string, id: string) => (await api.post(endpoints.accountsPayable.invoices(branchId) + '/' + id + '/approve')).data,
  supplierPayments: async (branchId: string) => (await api.get(endpoints.accountsPayable.payments(branchId))).data,
  accounts: async (branchId: string) => (await api.get(endpoints.accounting.accounts(branchId))).data,
  journals: async (branchId: string) => (await api.get(endpoints.accounting.journals(branchId))).data,
  trialBalance: async (branchId: string, from: string, to: string, currencyCode: string) =>
    (await api.get(endpoints.accounting.trialBalance(branchId), { params: { from, to, currencyCode } })).data,
};
export const hrmsService = {
  myProfile: async () => (await api.get('/hrms/my/profile')).data,
  leaveTypes: async (branchId:string) => (await api.get('/hrms/leave-types',{params:{branchId}})).data,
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
export type GuestOrderInput = { idempotencyKey: string; guestAccessToken: string; channel: 'Online' | 'online'; customerName?: string | null; customerPhone?: string | null; tableLabel?: string | null; items: Array<{productId:string;variantId?:string|null;quantity:number;modifierOptionIds?:string[]|null}>; diningTableId?: string | null };
export function createGuestAccessToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(Array.from(bytes, (value) => String.fromCharCode(value)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
export type OperationalMenu = {
  branch: { id: string; name: string; code: string; defaultCurrencyCode: string };
  generatedAtUtc: string;
  categories: Array<{ id: string; code: string; name: string }>;
  products: Array<{ id: string; sku: string; name: string; description?: string; fulfilmentType: string; kind: string;
    category: { id: string; code: string; name: string }; tax?: { ratePercent: number; isTaxInclusive: boolean };
    price?: { amount: number; currencyCode: string };
    variants: Array<{ id: string; sku: string; name: string; price: { amount: number; currencyCode: string } }>;
    modifierGroups: Array<{ id: string; name: string; minimumSelections: number; maximumSelections: number; isRequired: boolean;
      options: Array<{ id: string; name: string; priceDelta: number; isDefault: boolean }> }> }>;
};
export const applicationService = {
  branches: async (applicationCode: string) => (await api.get('/applications/' + applicationCode + '/branches')).data,
  operationalMenu: async (branchId: string, channel: 'DineIn' | 'Takeaway' | 'Delivery') =>
    (await api.get<OperationalMenu>('/branches/' + branchId + '/operations/menu', { params: { channel } })).data,
  tokenDisplayOrders: async (branchId: string) => (await api.get('/branches/' + branchId + '/token-display/active-orders')).data,
};
export const guestOrderingService = {
  menu: async (branchId: string) => (await publicApi.get<OperationalMenu>(endpoints.onlineOrdering.menu(branchId))).data,
  status: async (branchId: string, orderId: string, guestToken: string) => (await publicApi.get(endpoints.onlineOrdering.status(branchId, orderId), { headers: { 'X-Guest-Order-Token': guestToken } })).data,
  create: async (branchId: string, body: GuestOrderInput) =>
    (await publicApi.post(endpoints.onlineOrdering.create(branchId), body)).data,
  startPayment: async (branchId: string, orderId: string, guestToken: string, body: unknown) =>
    (await publicApi.post(endpoints.onlineOrdering.payment(branchId, orderId), body, { headers: { 'X-Guest-Order-Token': guestToken } })).data,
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
  payrollRuns: async (branchId:string) => (await api.get('/hrms/payroll-runs',{params:{branchId}})).data,
  createPayrollRun: async (branchId:string, year:number, month:number) => (await api.post('/hrms/payroll-runs',{year,month},{params:{branchId}})).data,
  calculatePayroll: async (branchId:string, runId:string) => (await api.post('/hrms/payroll-runs/'+runId+'/calculate',{}, {params:{branchId}})).data,
  approvePayroll: async (branchId:string, runId:string) => (await api.post('/hrms/payroll-runs/'+runId+'/approve',{}, {params:{branchId}})).data,
  employeePayments: async (branchId:string, payrollRunId?:string) => (await api.get('/hrms/employee-payments',{params:{branchId,payrollRunId}})).data,
};

export const accountsPayableService = {
  invoices: async (branchId:string) => (await api.get('/branches/'+branchId+'/accounts-payable/invoices')).data,
  createInvoice: async (branchId:string,purchaseOrderId:string,body:unknown) => (await api.post('/branches/'+branchId+'/accounts-payable/purchase-orders/'+purchaseOrderId+'/invoices',body)).data,
  approveInvoice: async (branchId:string,id:string) => (await api.post('/branches/'+branchId+'/accounts-payable/invoices/'+id+'/approve')).data,
  voidInvoice: async (branchId:string,id:string,reason:string) => (await api.post('/branches/'+branchId+'/accounts-payable/invoices/'+id+'/void',{reason})).data,
  createPayment: async (branchId:string,body:unknown) => (await api.post('/branches/'+branchId+'/accounts-payable/payments',body)).data,
  reversePayment: async (branchId:string,id:string,reason:string) => (await api.post('/branches/'+branchId+'/accounts-payable/payments/'+id+'/reverse',{reason})).data,
  supplierBalance: async (branchId:string,supplierId:string) => (await api.get('/branches/'+branchId+'/accounts-payable/suppliers/'+supplierId+'/balance')).data,
};
export const accountingService = {
  accounts: async (branchId:string) => (await api.get('/branches/'+branchId+'/accounting/accounts')).data,
  createAccount: async (branchId:string,body:unknown) => (await api.post('/branches/'+branchId+'/accounting/accounts',body)).data,
  seedDefaultAccounts: async (branchId:string) => (await api.post('/branches/'+branchId+'/accounting/accounts/seed-defaults')).data,
  periods: async (branchId:string) => (await api.get('/branches/'+branchId+'/accounting/financial-periods')).data,
  createPeriod: async (branchId:string,body:unknown) => (await api.post('/branches/'+branchId+'/accounting/financial-periods',body)).data,
  closePeriod: async (branchId:string,id:string) => (await api.post('/branches/'+branchId+'/accounting/financial-periods/'+id+'/close')).data,
  journals: async (branchId:string,from?:string,to?:string) => (await api.get('/branches/'+branchId+'/accounting/journal-entries',{params:{from,to}})).data,
  createJournal: async (branchId:string,body:unknown) => (await api.post('/branches/'+branchId+'/accounting/journal-entries',body)).data,
  reverseJournal: async (branchId:string,id:string,body:unknown) => (await api.post('/branches/'+branchId+'/accounting/journal-entries/'+id+'/reverse',body)).data,
  trialBalance: async (branchId:string,from:string,to:string,currencyCode:string) => (await api.get('/branches/'+branchId+'/accounting/reports/trial-balance',{params:{from,to,currencyCode}})).data,
};

export const applicationRoleService = {
  branchEntitlements: async (applicationCode:string) => (await api.get('/subscriptions/applications/'+applicationCode+'/branches')).data,
  assign: async (membershipId:string,applicationCode:string,branchId:string,role:string) =>
    (await api.put('/subscriptions/users/'+membershipId+'/applications/'+applicationCode+'/branches/'+branchId+'/role',{role})).data,
  revoke: async (membershipId:string,applicationCode:string,branchId:string) =>
    (await api.delete('/subscriptions/users/'+membershipId+'/applications/'+applicationCode+'/branches/'+branchId+'/role')).data,
};

export const subscriptionService = {
  subscriptions: async () => (await api.get('/subscriptions/applications')).data,
  auditEvents: async (take=100) => (await api.get('/subscriptions/audit-events',{params:{take}})).data,
  bundles: async () => (await api.get('/customer/subscription-bundles')).data,
  configureBranch: async (applicationCode:string,branchId:string,body:{isEnabled:boolean;features:string[]}) =>
    (await api.put('/subscriptions/applications/'+applicationCode+'/branches/'+branchId,body)).data,
  createCheckout: async (bundleCode:string,branchIds:string[],idempotencyKey:string) =>
    (await api.post('/customer/subscription-checkouts',{bundleCode,idempotencyKey,branchIds})).data,
  getCheckout: async (checkoutId:string) => (await api.get('/customer/subscription-checkouts/'+checkoutId)).data,
};

export type BranchRecord={id:string;name:string;code:string;address:{addressLine1:string;addressLine2?:string|null;city:string;state:string;postalCode:string;countryCode:string};timeZoneId:string;isActive:boolean;businessHours:Array<{dayOfWeek:number;isClosed:boolean;opensAt?:string|null;closesAt?:string|null;closesNextDay:boolean}>};
export const branchAdminService={
  list:async()=>(await api.get<BranchRecord[]>('/branches/')).data,
  create:async(body:unknown)=>(await api.post('/branches/',body)).data,
  update:async(id:string,body:unknown)=>(await api.put('/branches/'+id,body)).data,
  setStatus:async(id:string,isActive:boolean)=>(await api.patch('/branches/'+id+'/status',{isActive})).data,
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
  payments:async(branchId:string,runId?:string)=>(await api.get('/hrms/employee-payments',{params:{branchId,payrollRunId:runId}})).data,
  createPayment:async(branchId:string,body:unknown)=>(await api.post('/hrms/employee-payments',body,{params:{branchId}})).data,
  confirmPayment:async(branchId:string,id:string)=>(await api.post('/hrms/employee-payments/'+id+'/confirm',{}, {params:{branchId}})).data,\n  initiatePayout:async(branchId:string,id:string,mode='IMPS')=>(await api.post('/hrms/employee-payments/'+id+'/initiate',{mode},{params:{branchId}})).data,
  fail:async(branchId:string,id:string,reason:string)=>(await api.post('/hrms/employee-payments/'+id+'/fail',{reason},{params:{branchId}})).data,
  retry:async(branchId:string,id:string,reference?:string)=>(await api.post('/hrms/employee-payments/'+id+'/retry',{reference:reference||null},{params:{branchId}})).data,
  reverse:async(branchId:string,id:string,reversalReference:string,note?:string)=>(await api.post('/hrms/employee-payments/'+id+'/reverse',{reversalReference,note},{params:{branchId}})).data,

};
