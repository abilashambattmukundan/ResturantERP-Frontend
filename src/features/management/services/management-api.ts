import { api } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type CatalogProduct = { id: string; sku: string; name: string; description?: string; status: string; categoryId?: string; fulfilmentType?: string };

export type UserApplicationBranchRole = {
  membershipId: string;
  branchId: string;
  applicationCode: string;
  role: string;
  isActive: boolean;
};

export const organizationService = {
  current: async () => (await api.get('/organizations/current')).data,
  license: async () => (await api.get('/organizations/current/license')).data,
  branches: async () => (await api.get(endpoints.branches)).data,
  users: async () => (await api.get(endpoints.identity.users)).data,
  createUser: async (body: unknown) => (await api.post(endpoints.identity.users, body)).data,
  updateUserStatus: async (id: string, isActive: boolean) => (await api.patch(endpoints.identity.users + id + '/status', { isActive })).data,
  changeUserRole: async (id: string, body: unknown) => (await api.put(endpoints.identity.users + id + '/role', body)).data,
  replaceUserBranches: async (id: string, branchIds: string[]) => (await api.put(endpoints.identity.users + id + '/branch-access', { branchIds })).data,
  applicationRoles: async (membershipId: string) =>
    (await api.get<UserApplicationBranchRole[]>('/subscriptions/users/' + membershipId + '/applications/roles')).data,
  assignApplicationBranchRole: async (membershipId: string, applicationCode: string, branchId: string, role: string) =>
    (await api.put('/subscriptions/users/' + membershipId + '/applications/' + applicationCode + '/branches/' + branchId + '/role', { role })).data,
  revokeApplicationBranchRole: async (membershipId: string, applicationCode: string, branchId: string) =>
    (await api.delete('/subscriptions/users/' + membershipId + '/applications/' + applicationCode + '/branches/' + branchId + '/role')).data,
};

export const catalogService = {
  categories: async () => (await api.get('/catalog/categories')).data,
  units: async () => (await api.get('/catalog/units')).data,
  taxProfiles: async () => (await api.get('/catalog/tax-profiles')).data,
  products: async (params?: Record<string, unknown>) => (await api.get<CatalogProduct[]>('/catalog/products', { params })).data,
  product: async (id: string) => (await api.get('/catalog/products/' + id)).data,
  createProduct: async (body: unknown) => (await api.post('/catalog/products', body)).data,
  updateProduct: async (id: string, body: unknown) => (await api.put('/catalog/products/' + id, body)).data,
  setProductStatus: async (id: string, status: string) => (await api.patch('/catalog/products/' + id + '/status', { status })).data,
  addPrice: async (id: string, body: unknown) => (await api.post('/catalog/products/' + id + '/prices', body)).data,
  assortment: async (branchId: string) => (await api.get(endpoints.catalog.assortment(branchId))).data,
  batches: async (branchId: string) => (await api.get(endpoints.catalog.batches(branchId))).data,
};

export type BranchRecord={id:string;name:string;code:string;address:{addressLine1:string;addressLine2?:string|null;city:string;state:string;postalCode:string;countryCode:string};timeZoneId:string;isActive:boolean;businessHours:Array<{dayOfWeek:number;isClosed:boolean;opensAt?:string|null;closesAt?:string|null;closesNextDay:boolean}>};

export const branchAdminService={
  list:async()=>(await api.get<BranchRecord[]>('/branches/')).data,
  create:async(body:unknown)=>(await api.post('/branches/',body)).data,
  update:async(id:string,body:unknown)=>(await api.put('/branches/'+id,body)).data,
  setStatus:async(id:string,isActive:boolean)=>(await api.patch('/branches/'+id+'/status',{isActive})).data,
};
