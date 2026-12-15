import { useQuery } from '@tanstack/react-query';
import { organizationService } from '../services/management-api';

export function useManagementOrganization() {
  const organization = useQuery({ queryKey: ['management', 'organization'], queryFn: organizationService.current });
  const license = useQuery({ queryKey: ['management', 'organization-license'], queryFn: organizationService.license });
  return { organization, license };
}
