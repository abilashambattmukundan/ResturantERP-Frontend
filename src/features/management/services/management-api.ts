import { api } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type CatalogProductVoiceAlias = { languageCode: string; phrase: string };
export type CatalogProduct = { id: string; sku: string; name: string; description?: string; status: string; categoryId?: string; fulfilmentType?: string; voiceAliases?: CatalogProductVoiceAlias[] };

export type UserApplicationBranchRole = {
  membershipId: string;
  branchId: string;
  applicationCode: string;
  role: string;
  isActive: boolean;
};

export type SubscriptionBundle = {
  code: string;
  name: string;
  priceAmount: number;
  currencyCode: string;
  billingCycle: string;
  applications: Array<{ applicationCode: string; features: Array<{ featureCode: string }> }>;
};

export type ApplicationSubscription = {
  id: string;
  organizationId: string;
  applicationCode: string;
  subscriptionReference: string;
  status: string;
  startsAtUtc: string;
  currentPeriodStartsAtUtc: string;
  currentPeriodEndsAtUtc: string;
  trialEndsAtUtc?: string | null;
  autoRenew: boolean;
  isEffectiveNow: boolean;
  features: string[];
};

export type BranchApplicationEntitlement = {
  branchId: string;
  applicationCode: string;
  isEnabled: boolean;
  features: string[];
};

export type SubscriptionCheckout = {
  id: string;
  bundleCode: string;
  branchIds: string[];
  amount: number;
  currencyCode: string;
  billingCycle: string;
  status: string;
  providerOrderId?: string | null;
  gatewayKeyId?: string | null;
  providerPaymentId?: string | null;
  createdAtUtc: string;
  paidAtUtc?: string | null;
  provisionedAtUtc?: string | null;
};

export type CustomerRecurringPurchaseContext = {
  organizationId: string;
  installationId: string;
  branchRosterRevision: number;
  branchRosterHash: string;
  generatedAtUtc: string;
  branches: Array<{ branchId: string; name: string; code: string; isActive: boolean }>;
  delivery: {
    isAvailable: boolean;
    lastAcknowledgedRevision: number;
    pendingMessages: number;
    isDeadLettered: boolean;
    isSynchronized: boolean;
  };
  canPurchase: boolean;
};

export type CommercialRecurringContract = {
  id: string;
  organizationId: string;
  installationId: string;
  planRevisionId: string;
  bundleCode: string;
  branchIds: string[];
  branchRosterRevision: number;
  amountMinor: number;
  currencyCode: string;
  status: string;
  providerSubscriptionId?: string | null;
  providerPlanId: string;
  totalCount: number;
  paidCount: number;
  paidThroughUtc?: string | null;
  nextChargeAtUtc?: string | null;
  autoRenew: boolean;
  cancelAtCycleEnd: boolean;
  createdAtUtc: string;
};

export type CustomerRecurringPurchaseCheckout = {
  contract: CommercialRecurringContract;
  razorpayPublicKeyId: string;
};

export type CustomerRecurringCheckoutVerification = {
  verified: boolean;
  contract: CommercialRecurringContract;
};

export const organizationService = {
  current: async () => (await api.get('/organizations/current')).data,
  license: async () => (await api.get('/organizations/current/license')).data,
  branches: async () => (await api.get(endpoints.branches)).data,
  users: async () => (await api.get(endpoints.identity.users)).data,
  createUser: async (body: unknown) => (await api.post(endpoints.identity.users, body)).data,
  updateUserStatus: async (id: string, isActive: boolean) => (await api.patch(endpoints.identity.users + id + '/status', { isActive })).data,
  changeUserRole: async (id: string, body: unknown) => (await api.put(endpoints.identity.users + id + '/role', body)).data,
  replaceUserBranches: async (id: string, branchIds: string[]) => (await api.put(endpoints.identity.users + id + '/branch-access', { branchIds })).data,
  applicationRoles: async (membershipId: string) =>
    (await api.get<UserApplicationBranchRole[]>('/subscriptions/users/' + membershipId + '/applications/roles')).data,
  assignApplicationBranchRole: async (membershipId: string, applicationCode: string, branchId: string, role: string) =>
    (await api.put('/subscriptions/users/' + membershipId + '/applications/' + applicationCode + '/branches/' + branchId + '/role', { role })).data,
  revokeApplicationBranchRole: async (membershipId: string, applicationCode: string, branchId: string) =>
    (await api.delete('/subscriptions/users/' + membershipId + '/applications/' + applicationCode + '/branches/' + branchId + '/role')).data,
  applicationSubscriptions: async () => (await api.get<ApplicationSubscription[]>('/subscriptions/applications')).data,
  applicationBranchEntitlements: async (applicationCode: string) =>
    (await api.get<BranchApplicationEntitlement[]>('/subscriptions/applications/' + applicationCode + '/branches')).data,
  configureApplicationBranch: async (applicationCode: string, branchId: string, body: { isEnabled: boolean; features: string[] }) =>
    (await api.put('/subscriptions/applications/' + applicationCode + '/branches/' + branchId, body)).data,
  cancelApplicationSubscription: async (applicationCode: string) =>
    (await api.post('/subscriptions/applications/' + applicationCode + '/cancel')).data,
  applicationAccessAuditEvents: async (take = 100) =>
    (await api.get('/subscriptions/audit-events', { params: { take } })).data,
  subscriptionBundles: async () => (await api.get<SubscriptionBundle[]>('/customer/subscription-bundles')).data,
  recurringSubscriptionBundles: async () =>
    (await api.get<SubscriptionBundle[]>('/customer/recurring-subscription-purchases/bundles')).data,
  createSubscriptionCheckout: async (body: { bundleCode: string; idempotencyKey: string; branchIds: string[] }) =>
    (await api.post<SubscriptionCheckout>('/customer/subscription-checkouts', body)).data,
  subscriptionCheckout: async (checkoutId: string) =>
    (await api.get<SubscriptionCheckout>('/customer/subscription-checkouts/' + checkoutId)).data,

  recurringPurchaseContext: async () =>
    (await api.get<CustomerRecurringPurchaseContext>('/customer/recurring-subscription-purchases/context')).data,
  createRecurringPurchase: async (body: {
    authorizationId: string;
    bundleCode: string;
    branchIds: string[];
    branchRosterRevision: number;
    totalCount: number;
  }) =>
    (await api.post<CustomerRecurringPurchaseCheckout>(
      '/customer/recurring-subscription-purchases/', body,
    )).data,
  verifyRecurringCheckout: async (body: {
    authorizationId: string;
    paymentId: string;
    providerSubscriptionId: string;
    razorpaySignature: string;
  }) =>
    (await api.post<CustomerRecurringCheckoutVerification>(
      '/customer/recurring-subscription-purchases/verify-checkout', body,
    )).data,

  recurringContracts: async () =>
    (await api.get<CommercialRecurringContract[]>(
      '/customer/recurring-subscription-purchases/contracts',
    )).data,
  cancelRecurringContract: async (contractId: string, body: { cancelAtCycleEnd: boolean }) =>
    (await api.post<CommercialRecurringContract>(
      '/customer/recurring-subscription-purchases/contracts/' +
      encodeURIComponent(contractId) + '/cancel',
      body,
    )).data,
};

export type ManagementCurrencyTotal = {
  currencyCode: string;
  count: number;
  amount: number;
};

export type ManagementBranchSales = {
  branchId: string;
  branchName: string;
  branchCode: string;
  timeZoneId: string;
  isActive: boolean;
  orderCount: number;
  orderValueByCurrency: ManagementCurrencyTotal[];
  capturedPaymentsByCurrency: ManagementCurrencyTotal[];
  refundedPaymentsByCurrency: ManagementCurrencyTotal[];
};

export type ManagementSalesChannel = {
  channel: string;
  currencyCode: string;
  orderCount: number;
  orderValue: number;
};

export type ManagementSalesDay = {
  utcDate: string;
  currencyCode: string;
  orderCount: number;
  orderValue: number;
};

export type ManagementTopProduct = {
  productId: string;
  productName: string;
  unitCode: string;
  currencyCode: string;
  unitsSold: number;
  netLineSubtotal: number;
  orderCount: number;
};

export type ManagementCapturedPaymentMethod = {
  method: string;
  currencyCode: string;
  count: number;
  amount: number;
};

export type ManagementSalesReport = {
  fromUtc: string;
  toUtc: string;
  branchCount: number;
  activeBranchCount: number;
  orderCount: number;
  orderValueByCurrency: ManagementCurrencyTotal[];
  capturedPaymentsByCurrency: ManagementCurrencyTotal[];
  refundedPaymentsByCurrency: ManagementCurrencyTotal[];
  branches: ManagementBranchSales[];
  cancelledOrdersByCurrency: ManagementCurrencyTotal[];
  salesByChannel: ManagementSalesChannel[];
  dailySales: ManagementSalesDay[];
  topProducts: ManagementTopProduct[];
  capturedPaymentsByMethod: ManagementCapturedPaymentMethod[];
  hourlySales: ManagementSalesHour[];
};

export type ManagementSalesHour = {
  branchId: string;
  branchName: string;
  branchCode: string;
  timeZoneId: string;
  localHour: number;
  currencyCode: string;
  orderCount: number;
  orderValue: number;
  isPeakHour: boolean;
  isQuietHour: boolean;
};

export const managementAnalyticsService = {
  sales: async (fromUtc: string, toUtc: string) =>
    (await api.get<ManagementSalesReport>('/management/reports/sales', {
      params: { fromUtc, toUtc },
    })).data,
};

export type ManagementPageResponse<T> = {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type ManagementInventoryItem = {
  branchId: string;
  branchName: string;
  branchCode: string;
  productId: string;
  productSku: string;
  productName: string;
  productStatus: string;
  variantId?: string | null;
  unitId: string;
  unitCode: string;
  unitName: string;
  onHandQuantity: number;
  availableQuantity: number;
  quarantinedQuantity: number;
  expiredQuantity: number;
  batchCount: number;
  expiringWithin30DaysBatchCount: number;
};

export type ManagementInventoryBatch = {
  branchId: string;
  branchName: string;
  branchCode: string;
  batchId: string;
  batchNumber: string;
  productId: string;
  productSku: string;
  productName: string;
  variantId?: string | null;
  unitId: string;
  unitCode: string;
  unitName: string;
  status: string;
  expiresOn?: string | null;
  onHandQuantity: number;
  availableQuantity: number;
};

export type ManagementStockCountRequest = {
  idempotencyKey: string;
  countedOn: string;
  notes?: string | null;
  items: Array<{ batchId: string; countedQuantity: number }>;
};

export type ManagementStockCount = {
  id: string;
  branchId: string;
  countNumber: string;
  countedOn: string;
  status: string;
  postedAtUtc: string;
  notes?: string | null;
  items: Array<{ batchId: string; batchNumber: string; systemQuantity: number; countedQuantity: number; variance: number }>;
};

export type ManagementWasteRequest = {
  idempotencyKey: string;
  category: 'Spoilage' | 'Expired' | 'Damaged' | 'Preparation' | 'Contamination' | 'Other';
  reason: string;
  items: Array<{ batchId: string; quantity: number }>;
};

export type ManagementWasteRecord = {
  id: string;
  branchId: string;
  wasteNumber: string;
  category: string;
  reason: string;
  recordedAtUtc: string;
  items: Array<{ batchId: string; batchNumber: string; quantity: number }>;
};

export type ManagementStockCountListItem = {
  id: string;
  branchId: string;
  countNumber: string;
  countedOn: string;
  status: string;
  postedAtUtc: string;
  notes?: string | null;
  lineCount: number;
};

export type ManagementWasteRecordListItem = {
  id: string;
  branchId: string;
  wasteNumber: string;
  category: string;
  reason: string;
  recordedAtUtc: string;
  lineCount: number;
};

export type ManagementInventoryHistoryQuery = {
  search?: string;
  page?: number;
  pageSize?: number;
};

export type ManagementOrder = {
  orderId: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  orderNumber: string;
  channel: string;
  status: string;
  discountApprovalStatus: string;
  currencyCode: string;
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  grossCapturedAmount: number;
  refundedAmount: number;
  netPaidAmount: number;
  amountDue: number;
  paymentState: string;
  createdAtUtc: string;
};

export type ManagementPayment = {
  paymentId: string;
  orderId: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  orderNumber: string;
  method: string;
  status: string;
  amount: number;
  currencyCode: string;
  createdAtUtc: string;
  capturedAtUtc?: string | null;
  refundedAtUtc?: string | null;
};

export type ManagementOrderLineDetail = {
  lineId: string;
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  modifierTotal: number;
  taxRatePercent: number;
  taxInclusive: boolean;
  lineSubtotal: number;
  taxAmount: number;
  lineTotal: number;
  modifierSnapshotJson: string;
  diningAreaId?: string | null;
  diningAreaNameSnapshot?: string | null;
};

export type ManagementOrderPaymentDetail = {
  paymentId: string;
  method: string;
  status: string;
  amount: number;
  currencyCode: string;
  createdAtUtc: string;
  capturedAtUtc?: string | null;
  refundedAtUtc?: string | null;
};

export type ManagementOrderDetail = {
  orderId: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  orderNumber: string;
  channel: string;
  status: string;
  discountApprovalStatus: string;
  currencyCode: string;
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  grossCapturedAmount: number;
  refundedAmount: number;
  netPaidAmount: number;
  amountDue: number;
  paymentState: string;
  tableLabel?: string | null;
  diningAreaNameSnapshot?: string | null;
  tableCodeSnapshot?: string | null;
  discountPolicyNameSnapshot?: string | null;
  discountAmount: number;
  discountReason?: string | null;
  discountRequestedAtUtc?: string | null;
  discountApprovedAtUtc?: string | null;
  discountRejectedAtUtc?: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  cancelledAtUtc?: string | null;
  items: ManagementOrderLineDetail[];
  payments: ManagementOrderPaymentDetail[];
};

export type ManagementPaymentDetail = {
  paymentId: string;
  orderId: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  orderNumber: string;
  method: string;
  status: string;
  amount: number;
  currencyCode: string;
  createdAtUtc: string;
  updatedAtUtc: string;
  capturedAtUtc?: string | null;
  refundedAtUtc?: string | null;
};

export type ManagementInventoryQuery = {
  branchId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type ManagementOrdersQuery = {
  branchId?: string;
  status?: string;
  channel?: string;
  fromUtc?: string;
  toUtc?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type ManagementPaymentsQuery = {
  branchId?: string;
  status?: string;
  method?: string;
  fromUtc?: string;
  toUtc?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export const managementOperationsService = {
  inventory: async (params: ManagementInventoryQuery = {}) =>
    (await api.get<ManagementPageResponse<ManagementInventoryItem>>('/management/inventory', { params })).data,
  inventoryBatches: async (branchId: string, params: { search?: string; page?: number; pageSize?: number } = {}) =>
    (await api.get<ManagementPageResponse<ManagementInventoryBatch>>(
      '/management/inventory/' + branchId + '/batches', { params },
    )).data,
  createStockCount: async (branchId: string, body: ManagementStockCountRequest) =>
    (await api.post<ManagementStockCount>(
      '/management/inventory/' + branchId + '/stock-counts', body,
    )).data,
  createWasteRecord: async (branchId: string, body: ManagementWasteRequest) =>
    (await api.post<ManagementWasteRecord>(
      '/management/inventory/' + branchId + '/waste', body,
    )).data,
  stockCounts: async (branchId: string, params: ManagementInventoryHistoryQuery = {}) =>
    (await api.get<ManagementPageResponse<ManagementStockCountListItem>>(
      '/management/inventory/' + branchId + '/stock-counts', { params },
    )).data,
  stockCount: async (branchId: string, stockCountId: string) =>
    (await api.get<ManagementStockCount>(
      '/management/inventory/' + branchId + '/stock-counts/' + stockCountId,
    )).data,
  wasteRecords: async (branchId: string, params: ManagementInventoryHistoryQuery = {}) =>
    (await api.get<ManagementPageResponse<ManagementWasteRecordListItem>>(
      '/management/inventory/' + branchId + '/waste', { params },
    )).data,
  wasteRecord: async (branchId: string, wasteRecordId: string) =>
    (await api.get<ManagementWasteRecord>(
      '/management/inventory/' + branchId + '/waste/' + wasteRecordId,
    )).data,
  orders: async (params: ManagementOrdersQuery = {}) =>
    (await api.get<ManagementPageResponse<ManagementOrder>>('/management/orders', { params })).data,
  payments: async (params: ManagementPaymentsQuery = {}) =>
    (await api.get<ManagementPageResponse<ManagementPayment>>('/management/payments', { params })).data,
  orderDetail: async (orderId: string) =>
    (await api.get<ManagementOrderDetail>('/management/orders/' + encodeURIComponent(orderId))).data,
  paymentDetail: async (paymentId: string) =>
    (await api.get<ManagementPaymentDetail>('/management/payments/' + encodeURIComponent(paymentId))).data,
};

export const catalogService = {
  categories: async () => (await api.get('/catalog/categories')).data,
  units: async () => (await api.get('/catalog/units')).data,
  taxProfiles: async () => (await api.get('/catalog/tax-profiles')).data,
  products: async (params?: Record<string, unknown>) => (await api.get<CatalogProduct[]>('/catalog/products', { params })).data,
  product: async (id: string) => (await api.get('/catalog/products/' + id)).data,
  createProduct: async (body: unknown) => (await api.post('/catalog/products', body)).data,
  updateProduct: async (id: string, body: unknown) => (await api.put('/catalog/products/' + id, body)).data,
  setProductVoiceAliases: async (id: string, voiceAliases: CatalogProductVoiceAlias[]) =>
    (await api.put<CatalogProduct>('/catalog/products/' + id + '/voice-aliases', { voiceAliases })).data,
  setProductStatus: async (id: string, status: string) => (await api.patch('/catalog/products/' + id + '/status', { status })).data,
  addPrice: async (id: string, body: unknown) => (await api.post('/catalog/products/' + id + '/prices', body)).data,
  assortment: async (branchId: string) => (await api.get(endpoints.catalog.assortment(branchId))).data,
  batches: async (branchId: string) => (await api.get(endpoints.catalog.batches(branchId))).data,
};

export type BranchRecord={id:string;name:string;code:string;address:{addressLine1:string;addressLine2?:string|null;city:string;state:string;postalCode:string;countryCode:string};timeZoneId:string;isActive:boolean;businessHours:Array<{dayOfWeek:number;isClosed:boolean;opensAt?:string|null;closesAt?:string|null;closesNextDay:boolean}>};

export const branchAdminService={
  list:async()=>(await api.get<BranchRecord[]>('/branches/')).data,
  create:async(body:unknown)=>(await api.post('/branches/',body)).data,
  update:async(id:string,body:unknown)=>(await api.put('/branches/'+id,body)).data,
  setStatus:async(id:string,isActive:boolean)=>(await api.patch('/branches/'+id+'/status',{isActive})).data,
};
