import { api } from '../../lib/api';
import { endpoints } from '../../lib/endpoints';
import type { OperationalMenu } from '../contracts/operational-menu';

export type OrderListItem = {
  id: string;
  branchId: string;
  orderNumber: string;
  channel: string;
  status: string;
  currencyCode: string;
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  customerName?: string | null;
  customerPhone?: string | null;
  tableLabel?: string | null;
  createdAtUtc: string;
  items: {
    id: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    lineSubtotal: number;
    taxAmount: number;
    lineTotal: number;
  }[];
  diningTableId?: string | null;
  diningAreaId?: string | null;
  diningAreaName?: string | null;
  tableCode?: string | null;
};
export type OrderPageResponse = {
  items: OrderListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
};
export type OrderListQuery = {
  status?: string;
  channel?: string;
  activeOnly?: boolean;
  paidOnly?: boolean;
  fromUtc?: string;
  toUtc?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

export type OrderSummary = {
  id: string;
  orderNumber?: string;
  status: string;
  totalAmount?: number;
  grandTotal?: number;
  subtotal?: number;
  taxTotal?: number;
  currencyCode?: string;
  createdAtUtc?: string;
  customerName?: string | null;
  customerPhone?: string | null;
  items?: {
    id: string;
    productName: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }[];
  payments?: {
    id: string;
    method: string;
    amount: number;
    currencyCode: string;
    status: string;
  }[];
};

export const orderEntryService = {
  listBranchOrders: async (branchId: string, query: OrderListQuery = {}) =>
    (await api.get<OrderPageResponse>('/branches/' + branchId + '/orders', { params: query })).data,
  create: async (branchId: string, body: unknown) =>
    (await api.post(endpoints.orders.create(branchId), body)).data,
  get: async (id: string) =>
    (await api.get<OrderSummary>(endpoints.orders.order(id))).data,
  confirm: async (id: string) =>
    (await api.post(endpoints.orders.confirm(id))).data,
  cancel: async (id: string, body?: unknown) =>
    (await api.post(endpoints.orders.cancel(id), body ?? {})).data,
  startPayment: async (id: string, body: unknown) =>
    (await api.post(endpoints.orders.payments(id), body)).data,
  printReceipt: async (id: string) =>
    (await api.post('/orders/' + id + '/receipt/print')).data,
  receiptPrintHistory: async (id: string) =>
    (await api.get('/orders/' + id + '/receipt/print-history')).data,
  operationalMenu: async (
    branchId: string,
    channel: 'DineIn' | 'Takeaway' | 'Delivery',
  ) =>
    (
      await api.get<OperationalMenu>(
        '/branches/' + branchId + '/operations/menu',
        { params: { channel } },
      )
    ).data,
};
