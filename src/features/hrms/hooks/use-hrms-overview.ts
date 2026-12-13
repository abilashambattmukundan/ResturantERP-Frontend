import { useQuery } from '@tanstack/react-query';
import { hrmsService } from '../services/hrms-api';
export function useHrmsOverview(branchId: string) {
  return useQuery({ queryKey: ['hrms', 'overview', branchId], queryFn: () => hrmsService.overview(branchId), enabled: Boolean(branchId) });
}