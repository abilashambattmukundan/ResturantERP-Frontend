import { useQuery } from '@tanstack/react-query';
import { orderEntryService } from '../services/order-entry-api';
export function useOperationalMenu(branchId: string, channel: 'DineIn' | 'Takeaway' | 'Delivery') {
  return useQuery({ queryKey: ['operations', 'menu', branchId, channel], queryFn: () => orderEntryService.operationalMenu(branchId, channel), enabled: Boolean(branchId) });
}
