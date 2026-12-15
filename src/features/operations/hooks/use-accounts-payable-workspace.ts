import { useQuery } from '@tanstack/react-query';
import { accountsPayableService, procurementService } from '../services/operations-api';

export function useAccountsPayableWorkspace(branchId: string) {
  const invoices = useQuery({
    queryKey: ['operations', 'ap-invoices', branchId],
    queryFn: () => accountsPayableService.invoices(branchId),
    enabled: Boolean(branchId),
  });
  const purchaseOrders = useQuery({
    queryKey: ['operations', 'purchase-orders', branchId],
    queryFn: () => procurementService.purchaseOrders(branchId),
    enabled: Boolean(branchId),
  });
  return { invoices, purchaseOrders };
}
