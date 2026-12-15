import { useQuery } from '@tanstack/react-query';
import { procurementService } from '../services/operations-api';

export function useProcurementWorkspace(branchId: string) {
  const suppliers = useQuery({ queryKey: ['operations', 'suppliers'], queryFn: procurementService.suppliers });
  const purchaseOrders = useQuery({
    queryKey: ['operations', 'purchase-orders', branchId],
    queryFn: () => procurementService.purchaseOrders(branchId),
    enabled: Boolean(branchId),
  });
  return { suppliers, purchaseOrders };
}
