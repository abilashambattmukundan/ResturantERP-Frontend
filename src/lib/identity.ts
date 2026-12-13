import { api } from './api';

export type IdentityMe = {
  tenantId: string;
  objectId: string;
  organizationId: string;
  role: string;
  isOrganizationAdmin: boolean;
  branchIds: string[];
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
  branches: Array<{ branchId: string; isEnabled: boolean; role: string | null; features: string[] }>;
};

export type OrganizationLicense = {
  status: string;
  isEffectiveNow: boolean;
  interfaces: string[];
  capabilities: string[];
};

const applicationRequirements: Record<string, { interfaces: string[]; capabilities: string[] }> = {
  management: { interfaces: ['management'], capabilities: [] },
  pos: { interfaces: ['pos'], capabilities: [] },
  waiter: { interfaces: ['waiter'], capabilities: ['tableService'] },
  kitchen: { interfaces: ['kitchen'], capabilities: ['kitchenOperations'] },
  'token-display': { interfaces: ['tokenDisplay'], capabilities: ['orderTokenDisplay'] },
  'online-ordering': { interfaces: ['customerOrdering'], capabilities: ['onlineOrdering'] },
  operations: { interfaces: ['management'], capabilities: ['inventoryManagement', 'procurement', 'financeAccounting'] },
  hrms: { interfaces: ['hrms'], capabilities: ['staffManagement'] },
};

function normalizeCodes(values: string[]): Set<string> {
  return new Set(values.map((value) => value.replace(/[^a-z0-9]/gi, '').toLowerCase()));
}

export function mapLicenseToApplicationAccess(license: OrganizationLicense): ApplicationAccess[] {
  const interfaces = normalizeCodes(license.interfaces);
  const capabilities = normalizeCodes(license.capabilities);
  return Object.entries(applicationRequirements).map(([applicationCode, requirement]) => {
    const requiredInterfaces = requirement.interfaces.every((value) => interfaces.has(normalizeCodes([value]).values().next().value!));
    const features = requirement.capabilities.filter((value) => capabilities.has(normalizeCodes([value]).values().next().value!));
    const hasCapabilities = requirement.capabilities.length === 0 || features.length === requirement.capabilities.length;
    return {
      applicationCode,
      subscriptionStatus: license.status,
      isSubscriptionEffective: license.isEffectiveNow && requiredInterfaces && hasCapabilities,
      features,
      branches: [],
    };
  });
}

export async function getIdentityMe(): Promise<IdentityMe> {
  const { data } = await api.get<IdentityMe>('/identity/me');
  return data;
}

export async function getApplicationAccess(): Promise<ApplicationAccess[]> {
  // The backend's signed installation-license endpoint is the authoritative source.
  // Do not call the unimplemented /me/applications subscription alias.
  const { data } = await api.get<OrganizationLicense>('/organizations/current/license');
  return mapLicenseToApplicationAccess(data);
}

export async function getApplicationBranches(applicationCode: string): Promise<BranchChoice[]> {
  const access = (await getApplicationAccess()).find((item) => item.applicationCode === applicationCode);
  if (!access?.isSubscriptionEffective) return [];
  // BranchService returns only active branches in the current membership's permitted scope.
  const { data } = await api.get<Array<{ id: string; name: string; code: string; timeZoneId: string; isActive: boolean }>>('/branches/');
  return data.filter((branch) => branch.isActive).map((branch) => ({
    id: branch.id,
    name: branch.name,
    code: branch.code,
    timeZoneId: branch.timeZoneId,
    isEnabled: true,
    features: access.features,
  }));
}

export async function getBranches(): Promise<BranchChoice[]> {
  return getApplicationBranches('management');
}
