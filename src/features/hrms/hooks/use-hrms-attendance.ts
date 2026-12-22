import { useQuery } from '@tanstack/react-query';
import { hrmsAdminService } from '../services/hrms-api';

export function useHrmsBranchAttendance(branchId: string, date: string, enabled = true) {
  return useQuery({
    queryKey: ['hrms', 'attendance', branchId, date],
    queryFn: () => hrmsAdminService.branchAttendance(branchId, date),
    enabled: Boolean(branchId && date && enabled),
  });
}
