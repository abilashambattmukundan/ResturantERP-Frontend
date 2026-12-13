import { useQuery } from '@tanstack/react-query';
import { organizationService } from '../services/management-api';

export function useManagementUsers() {
  return useQuery({
    queryKey: ['management', 'identity', 'users'],
    queryFn: organizationService.users,
  });
}
