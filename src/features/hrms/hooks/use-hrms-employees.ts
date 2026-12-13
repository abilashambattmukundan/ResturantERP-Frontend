import { useQuery } from '@tanstack/react-query';
import { hrmsService } from '../services/hrms-api';

export function useHrmsEmployees(branchId: string, search = '') {
  return useQuery({
    queryKey: ['hrms', 'employees', branchId, search],
    queryFn: () => hrmsService.employees(branchId, search),
    enabled: Boolean(branchId),
  });
}
