import { api } from './api';
export type IdentityMe = {
  tenantId: string; objectId: string; organizationId: string; role: string;
  isOrganizationAdmin: boolean; branchIds: string[]; permissions: string[];
};
export type BranchChoice = { id: string; name: string; code?: string; isActive?: boolean };
export async function getIdentityMe(): Promise<IdentityMe> {
  const { data } = await api.get<IdentityMe>('/identity/me'); return data;
}
export async function getApplicationAccess(): Promise<unknown> {
  const { data } = await api.get('/me/applications'); return data;
}
export async function getBranches(): Promise<BranchChoice[]> {
  const { data } = await api.get<BranchChoice[]>('/branches/'); return data;
}
