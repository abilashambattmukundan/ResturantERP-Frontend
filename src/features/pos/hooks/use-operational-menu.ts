import { useQuery } from '@tanstack/react-query';
import { posMenuService } from '../services/menu-service';
export function useOperationalMenu(branchId: string, channel: 'DineIn' | 'Takeaway' | 'Delivery') {
  return useQuery({ queryKey: ['operations', 'menu', branchId, channel], queryFn: () => posMenuService.operationalMenu(branchId, channel), enabled: Boolean(branchId) });
}