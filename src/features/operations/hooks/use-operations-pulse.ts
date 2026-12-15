import { useQuery } from '@tanstack/react-query';
import { inventoryService, procurementService, financeService, accountingService } from '../services/operations-api';

export type OperationsPulseData = {
  inventory: Array<{ batchId: string; productId: string; productName: string; onHand: number; batchStatus: string }>;
  purchaseOrders: Array<{ id: string; orderNumber: string; status: string; supplierName: string; expectedDeliveryOn?: string }>;
  invoices: Array<{ id: string; invoiceNumber: string; status: string; outstandingAmount: number; dueDate: string; supplierId: string }>;
  journals: Array<{ id: string; entryNumber: string; status: string; entryDate: string; totalDebits: number; totalCredits: number }>;
};

export function useOperationsPulse(branchId: string) {
  return useQuery({
    queryKey: ['operations', 'pulse', branchId],
    queryFn: async (): Promise<OperationsPulseData> => {
      const [inventory, purchaseOrders, invoices, journals] = await Promise.all([
        inventoryService.balances(branchId),
        procurementService.purchaseOrders(branchId),
        financeService.invoices(branchId),
        accountingService.journals(branchId),
      ]);
      return { inventory, purchaseOrders, invoices, journals } as OperationsPulseData;
    },
    enabled: Boolean(branchId),
  });
}
