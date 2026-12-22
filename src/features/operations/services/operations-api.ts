import { api } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type InventoryBalance = { batchId: string; productId: string; productName: string; batchNumber: string; expiresOn?: string|null; onHand: number; batchStatus: string };

export type Supplier = { id: string; code: string; name: string; isActive: boolean };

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

export const bankReconciliationService = {
  statements: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/bank-statements', { params: { from, to } })).data,
  unmatched: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/bank-reconciliation/unmatched', { params: { from, to } })).data,
  matches: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/bank-reconciliation/matches', { params: { from, to } })).data,
  importStatement: async (branchId: string, body: unknown) =>
    (await api.post('/branches/' + branchId + '/accounting/bank-statements/import', body)).data,
  matchSettlement: async (branchId: string, body: unknown) =>
    (await api.post('/branches/' + branchId + '/accounting/bank-reconciliation/matches', body)).data,
  unmatch: async (branchId: string, matchId: string, body: { idempotencyKey: string; reason: string }) =>
    (await api.post('/branches/' + branchId + '/accounting/bank-reconciliation/matches/' + matchId + '/unmatch', body)).data,
  ageing: async (branchId: string, asOf?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/bank-reconciliation/ageing', { params: { asOf } })).data,
  escalations: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/bank-reconciliation/ageing/escalations', { params: { from, to } })).data,
  periods: async (branchId: string) =>
    (await api.get('/branches/' + branchId + '/accounting/bank-reconciliation/periods')).data,
  preparePeriod: async (branchId: string, body: unknown) =>
    (await api.post('/branches/' + branchId + '/accounting/bank-reconciliation/periods', body)).data,
  lockPeriod: async (branchId: string, periodId: string) =>
    (await api.post('/branches/' + branchId + '/accounting/bank-reconciliation/periods/' + periodId + '/lock')).data,
};

export const paymentSettlementService = {
  settlements: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/payment-settlements', { params: { from, to } })).data,
  importRazorpay: async (branchId: string, body: unknown) =>
    (await api.post('/branches/' + branchId + '/accounting/payment-settlements/razorpay', body)).data,
  reserveReleases: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/payment-settlements/reserve-releases', { params: { from, to } })).data,
  paymentDebits: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/payment-settlements/payment-debits', { params: { from, to } })).data,
  fxConversions: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/payment-settlements/fx-conversions', { params: { from, to } })).data,
  payoutOffsets: async (branchId: string, from?: string, to?: string) =>
    (await api.get('/branches/' + branchId + '/accounting/payment-settlements/payout-offsets', { params: { from, to } })).data,
};

export type OperationsAnalyticsFilters = { fromDate?: string; toDate?: string };
export type OperationsCurrencyAmount = { currencyCode: string; count: number; amount: number };
export type OperationsSalesReport = {
  branchId: string;
  fromDate: string;
  toDate: string;
  timeZoneId: string;
  orderCount: number;
  unitsSoldByUnit: Array<{ unitCode: string; unitDimension: string; quantity: number }>;
  orderValueByCurrency: OperationsCurrencyAmount[];
  cancelledOrdersByCurrency: OperationsCurrencyAmount[];
  salesByChannel: Array<{ channel: string; currencyCode: string; orderCount: number; orderValue: number }>;
  capturedPaymentsByCurrency: OperationsCurrencyAmount[];
  refundedPaymentsByCurrency: OperationsCurrencyAmount[];
  peakHours: Array<{ hourOfDay: number; orderCount: number }>;
  dailySales: Array<{ localDate: string; currencyCode: string; orderCount: number; orderValue: number }>;
  topProducts: Array<{ productId: string; productName: string; unitCode: string; currencyCode: string; unitsSold: number; lineRevenue: number; orderCount: number }>;
};
export type OperationsWasteReport = {
  branchId: string;
  fromDate: string;
  toDate: string;
  timeZoneId: string;
  wasteRecordCount: number;
  wasteLineCount: number;
  estimatedCostByCurrency: OperationsCurrencyAmount[];
  byCategory: Array<{ category: string; currencyCode: string; recordCount: number; lineCount: number; estimatedCost: number }>;
  mostWastedProducts: Array<{ productId: string; productName: string; unitCode: string; currencyCode: string; wastedQuantity: number; estimatedCost: number }>;
  dailyTrend: Array<{ localDate: string; currencyCode: string; recordCount: number; estimatedCost: number }>;
};

export type OperationsDiscountPerformance = {
  discountPolicyId?: string | null;
  discountPolicyName?: string | null;
  channel: string;
  currencyCode: string;
  approvalStatus: 'NotRequired' | 'Pending' | 'Approved' | 'Rejected';
  discountedOrderCount: number;
  policyDiscountAmount: number;
  customerSavingsAmount: number;
  ordersWithUnknownSavings: number;
  knownPreDiscountOrderValue: number;
  netOrderValue: number;
  cancelledOrderCount: number;
  estimatedRequestTimestampCount: number;
};
export type OperationsDiscountReport = {
  branchId: string;
  fromDate: string;
  toDate: string;
  timeZoneId: string;
  discountedOrderCount: number;
  byPolicyChannelAndStatus: OperationsDiscountPerformance[];
};

export const operationsAnalyticsService = {
  sales: async (branchId: string, filters: OperationsAnalyticsFilters) =>
    (await api.get<OperationsSalesReport>(
      '/branches/' + branchId + '/operations/reports/sales', { params: filters },
    )).data,
  waste: async (branchId: string, filters: OperationsAnalyticsFilters) =>
    (await api.get<OperationsWasteReport>(
      '/branches/' + branchId + '/operations/reports/waste', { params: filters },
    )).data,
  discounts: async (branchId: string, filters: OperationsAnalyticsFilters) =>
    (await api.get<OperationsDiscountReport>(
      '/branches/' + branchId + '/operations/reports/discounts', { params: filters },
    )).data,
};
