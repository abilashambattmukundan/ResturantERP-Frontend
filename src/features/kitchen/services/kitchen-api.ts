import { api, publicApi } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type KitchenTicket = { id: string; orderId: string; orderNumber: string; productName?: string; quantity?: number; status: string; queuedAtUtc?: string; notes?: string };

export const kitchenService = {
  tickets: async (branchId: string) => (await api.get<KitchenTicket[]>(endpoints.kitchen.tickets(branchId))).data,
  setStatus: async (branchId: string, ticketId: string, status: string) => (await api.patch(endpoints.kitchen.status(branchId, ticketId), { status })).data,
};
