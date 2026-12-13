import { useQuery } from '@tanstack/react-query';
import { accountingService } from '../services/operations-api';

export function useAccountingWorkspace(branchId: string, from: string, to: string, currencyCode: string) {
  const accounts = useQuery({ queryKey: ['operations', 'ledger-accounts', branchId], queryFn: () => accountingService.accounts(branchId), enabled: Boolean(branchId) });
  const periods = useQuery({ queryKey: ['operations', 'financial-periods', branchId], queryFn: () => accountingService.periods(branchId), enabled: Boolean(branchId) });
  const journals = useQuery({ queryKey: ['operations', 'journals', branchId], queryFn: () => accountingService.journals(branchId), enabled: Boolean(branchId) });
  const trial = useQuery({
    queryKey: ['operations', 'trial-balance', branchId, from, to, currencyCode],
    queryFn: () => accountingService.trialBalance(branchId, from, to, currencyCode),
    enabled: Boolean(branchId && from && to && from <= to),
  });
  return { accounts, periods, journals, trial };
}
