import { api } from './api';
import { endpoints } from './endpoints';

export type IdentityMe = {
  userId: string;
  authProvider: 'restaurant-erp' | 'entra-platform-admin';
  organizationId: string;
  role: string;
  isPlatformAdministrator: boolean;
  isPlatformAdministrator: boolean;
  isOrganizationAdmin: boolean;
  branchIds: string[];
  branchRoles: Array<{ branchId: string; role: string; permissions: string[] }>;
  permissions: string[];
};

export type BranchChoice = {
  id: string;
  name: string;
  code?: string;
  timeZoneId?: string;
  role?: string;
  isEnabled?: boolean;
  features?: string[];
};

export type ApplicationAccess = {
  applicationCode: string;
  subscriptionStatus: string;
  isSubscriptionEffective: boolean;
  features: string[];
  branches: Array<{
    branchId: string;
    isEnabled: boolean;
    role: string | null;
    features: string[];
  }>;
};

export type OrganizationLicense = {
  status: string;
  isEffectiveNow: boolean;
  interfaces: string[];
  capabilities: string[];
};

export type InstallationApplicationAccess = {
  applicationCode: string;
  licenseStatus: string;
  isAccessEffective: boolean;
  features: string[];
};

const applicationRequirements: Record<string, { interfaces: string[]; capabilities: string[] }> = {
  management: { interfaces: ['management'], capabilities: [] },
  pos: { interfaces: ['pos'], capabilities: [] },
  waiter: { interfaces: ['waiter'], capabilities: ['tableService'] },
  kitchen: { interfaces: ['kitchen'], capabilities: ['kitchenOperations'] },
  'token-display': { interfaces: ['tokenDisplay'], capabilities: ['orderTokenDisplay'] },
  'online-ordering': { interfaces: ['customerOrdering'], capabilities: ['onlineOrdering'] },
  operations: { interfaces: ['operations'], capabilities: ['inventoryManagement', 'procurement', 'financeAccounting'] },
  hrms: { interfaces: ['hrms'], capabilities: ['staffManagement'] },
};

function normalizeCode(value: string): string {
  return value.replace(/[^a-z0-9]/gi, '').toLowerCase();
}

function normalizeCodes(values: string[]): Set<string> {
  return new Set(values.map(normalizeCode));
}

/**
 * Legacy installation-envelope projection. This is useful for diagnostics only;
 * it is not a substitute for the commercial subscription and branch-role API.
 */
export function mapLicenseToApplicationAccess(license: OrganizationLicense): InstallationApplicationAccess[] {
  const interfaces = normalizeCodes(license.interfaces);
  const capabilities = normalizeCodes(license.capabilities);
  return Object.entries(applicationRequirements).map(([applicationCode, requirement]) => {
    const requiredInterfaces = requirement.interfaces.every((value) => interfaces.has(normalizeCode(value)));
    const features = requirement.capabilities.filter((value) => capabilities.has(normalizeCode(value)));
    const hasCapabilities = requirement.capabilities.length === 0 || features.length === requirement.capabilities.length;
    return {
      applicationCode,
      licenseStatus: license.status,
      isAccessEffective: license.isEffectiveNow && requiredInterfaces && hasCapabilities,
      features,
    };
  });
}

export async function getIdentityMe(): Promise<IdentityMe> {
  const { data } = await api.get<IdentityMe>(endpoints.identity.me);
  return data;
}

export async function getApplicationAccess(): Promise<ApplicationAccess[]> {
  const { data } = await api.get<ApplicationAccess[]>('/me/applications');
  return data;
}

type ApplicationBranchesResponse = {
  application: string;
  organizationId: string;
  branches: Array<{
    id: string;
    name: string;
    code: string;
    timeZoneId: string;
    role: string | null;
    isEnabled: boolean;
    features: string[];
  }>;
};

export async function getApplicationBranches(applicationCode: string): Promise<BranchChoice[]> {
  const access = (await getApplicationAccess()).find((item) => item.applicationCode === applicationCode);
  if (!access?.isSubscriptionEffective) return [];
  const { data } = await api.get<ApplicationBranchesResponse>(endpoints.applicationBranches(applicationCode));
  return data.branches
    .filter((branch) => branch.isEnabled)
    .map((branch) => ({
      id: branch.id,
      name: branch.name,
      code: branch.code,
      timeZoneId: branch.timeZoneId,
      role: branch.role ?? undefined,
      isEnabled: branch.isEnabled,
      features: branch.features,
    }));
}

export async function getBranches(): Promise<BranchChoice[]> {
  return getApplicationBranches('management');
}
