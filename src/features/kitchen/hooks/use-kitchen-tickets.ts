import { useQuery } from '@tanstack/react-query';
import { kitchenService } from '../services/kitchen-api';
export function useKitchenTickets(branchId: string) {
  return useQuery({ queryKey: ['kitchen', 'tickets', branchId], queryFn: () => kitchenService.tickets(branchId), enabled: Boolean(branchId), refetchInterval: 15000 });
}