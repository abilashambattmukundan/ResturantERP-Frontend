import { useQuery } from '@tanstack/react-query';
import { tokenDisplayService, type TokenDisplayScreenSettings } from '../services/token-display-api';
export type TokenOrder = { id: string; orderNumber: string; channel: string; status: string; tableCodeSnapshot?: string | null; createdAtUtc: string; updatedAtUtc: string };
export type TokenResponse = { branchId: string; generatedAtUtc: string; settings?: TokenDisplayScreenSettings; orders: TokenOrder[] };
export function useTokenDisplayOrders(branchId: string) {
  return useQuery({ queryKey: ['token-display', 'active-orders', branchId], queryFn: () => tokenDisplayService.tokenDisplayOrders(branchId) as Promise<TokenResponse>, enabled: Boolean(branchId), refetchInterval: 4000 });
}