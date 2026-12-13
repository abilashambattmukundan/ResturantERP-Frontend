import { useQuery } from '@tanstack/react-query';
import { guestOrderingService } from '../services/guest-ordering-api';
export function usePublicMenu(branchId: string) {
  return useQuery({ queryKey: ['public-menu', branchId], queryFn: () => guestOrderingService.menu(branchId), enabled: Boolean(branchId) });
}
export function useGuestOrderStatus(branchId: string, orderId: string | undefined, guestToken: string) {
  return useQuery({ queryKey: ['guest-order-status', branchId, orderId], queryFn: () => guestOrderingService.status(branchId, orderId!, guestToken), enabled: Boolean(branchId && orderId && guestToken), refetchInterval: 5000 });
}