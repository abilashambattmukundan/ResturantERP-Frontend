import { publicApi } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type GuestPaymentStatus = {
  method: 'cash' | 'card' | 'upi';
  amount: number;
  currencyCode: string;
  status: 'pending' | 'captured' | 'failed' | 'refundPending' | 'refunded';
  createdAtUtc: string;
  capturedAtUtc: string | null;
};

export type GuestOrderStatus = {
  id: string;
  branchId: string;
  orderNumber: string;
  status: string;
  currencyCode: string;
  subtotal: number;
  taxTotal: number;
  grandTotal: number;
  payments: GuestPaymentStatus[];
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

export type GuestServiceRequestType = 'Assistance' | 'Water' | 'Bill' | 'Cleaning' | 'Other';
export type GuestServiceRequestInput = {
  guestToken: string;
  requestType: GuestServiceRequestType;
  guestName?: string | null;
  note?: string | null;
};
export type GuestServiceRequestResponse = {
  id: string;
  branchId: string;
  diningTableId: string;
  tableCode: string;
  requestType: GuestServiceRequestType;
  guestName: string | null;
  note: string | null;
  status: 'Open' | 'InProgress' | 'Completed' | 'Cancelled';
  claimedByUserId: string | null;
  claimedAtUtc: string | null;
  completedAtUtc: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
};

export const guestOrderingService = {
  menu: async (branchId: string) => (await publicApi.get<OperationalMenu>(endpoints.onlineOrdering.menu(branchId))).data,
  createServiceRequest: async (body: GuestServiceRequestInput) =>
    (await publicApi.post<GuestServiceRequestResponse>(
      '/public/dining/guest-service-requests',
      body,
    )).data,
  status: async (branchId: string, orderId: string, guestToken: string) => (await publicApi.get<GuestOrderStatus>(endpoints.onlineOrdering.status(branchId, orderId), { headers: { 'X-Guest-Order-Token': guestToken } })).data,
  create: async (branchId: string, body: GuestOrderInput) =>
    (await publicApi.post(endpoints.onlineOrdering.create(branchId), body)).data,
  startPayment: async (branchId: string, orderId: string, guestToken: string, body: unknown) =>
    (await publicApi.post(endpoints.onlineOrdering.payment(branchId, orderId), body, { headers: { 'X-Guest-Order-Token': guestToken } })).data,
};
