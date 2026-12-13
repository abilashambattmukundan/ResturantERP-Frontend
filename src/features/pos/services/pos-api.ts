import { api, publicApi } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type OrderSummary = { id: string; orderNumber?: string; status: string; totalAmount?: number; currencyCode?: string; createdAtUtc?: string };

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

export const orderService = {
  create: async (branchId: string, body: unknown) => (await api.post(endpoints.orders.create(branchId), body)).data,
  get: async (id: string) => (await api.get<OrderSummary>(endpoints.orders.order(id))).data,
  confirm: async (id: string) => (await api.post(endpoints.orders.confirm(id))).data,
  cancel: async (id: string, body?: unknown) => (await api.post(endpoints.orders.cancel(id), body ?? {})).data,
  startPayment: async (id: string, body: unknown) => (await api.post(endpoints.orders.payments(id), body)).data,
};
