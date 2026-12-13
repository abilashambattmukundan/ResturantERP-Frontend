import { api } from './api';
export type IdentityMe = {
  tenantId: string; objectId: string; organizationId: string; role: string;
  isOrganizationAdmin: boolean; branchIds: string[]; permissions: string[];
};
export type BranchChoice = { id: string; name: string; code?: string; timeZoneId?: string; role?: string; isEnabled?: boolean; features?: string[] };
export type ApplicationAccess = { applicationCode: string; subscriptionStatus: string; isSubscriptionEffective: boolean; features: string[]; branches: Array<{branchId:string;isEnabled:boolean;role:string|null;features:string[]}> };
export async function getIdentityMe(): Promise<IdentityMe> {
  const { data } = await api.get<IdentityMe>('/identity/me'); return data;
}
export async function getApplicationAccess(): Promise<unknown> {
  const { data } = await api.get('/me/applications'); return data;
}
export async function getApplicationBranches(applicationCode: string): Promise<BranchChoice[]> {
  const { data } = await api.get<{ branches: BranchChoice[] }>('/applications/' + applicationCode + '/branches'); return data.branches;
}
export async function getBranches(): Promise<BranchChoice[]> { return getApplicationBranches('management'); }
