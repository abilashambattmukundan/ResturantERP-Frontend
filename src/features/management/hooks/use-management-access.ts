import { useQuery } from '@tanstack/react-query';
import { applicationRoleService, organizationService } from '../services/management-api';
export function useManagementUsers() {
  return useQuery({ queryKey: ['management', 'identity', 'users'], queryFn: organizationService.users });
}
export function useManagementApplicationEntitlements(applicationCode: string) {
  return useQuery({ queryKey: ['management', 'app-branch-entitlements', applicationCode], queryFn: () => applicationRoleService.branchEntitlements(applicationCode) });
}