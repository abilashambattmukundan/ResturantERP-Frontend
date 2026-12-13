import { useQuery } from '@tanstack/react-query';
import { inventoryService } from '../services/operations-api';
export function useInventoryBalances(branchId: string) {
  return useQuery({ queryKey: ['operations', 'inventory-balances', branchId], queryFn: () => inventoryService.balances(branchId), enabled: Boolean(branchId) });
}
export function useInventoryTransfers(branchId: string) {
  return useQuery({ queryKey: ['operations', 'inventory-transfers', branchId], queryFn: () => inventoryService.transfers(branchId), enabled: Boolean(branchId) });
}