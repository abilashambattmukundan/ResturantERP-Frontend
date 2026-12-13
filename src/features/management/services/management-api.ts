import { api, publicApi } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export type CatalogProduct = { id: string; sku: string; name: string; description?: string; status: string; categoryId?: string; fulfilmentType?: string };

export const organizationService = {
  current: async () => (await api.get('/organizations/current')).data,
  license: async () => (await api.get('/organizations/current/license')).data,
  branches: async () => (await api.get(endpoints.branches)).data,
  users: async () => (await api.get(endpoints.identity.users)).data,
  createUser: async (body: unknown) => (await api.post(endpoints.identity.users, body)).data,
  updateUserStatus: async (id: string, isActive: boolean) => (await api.patch(endpoints.identity.users + id + '/status', { isActive })).data,
  changeUserRole: async (id: string, body: unknown) => (await api.put(endpoints.identity.users + id + '/role', body)).data,
  replaceUserBranches: async (id: string, branchIds: string[]) => (await api.put(endpoints.identity.users + id + '/branch-access', { branchIds })).data,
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

export const applicationRoleService = {
  branchEntitlements: async (applicationCode:string) => (await api.get('/subscriptions/applications/'+applicationCode+'/branches')).data,
  assign: async (membershipId:string,applicationCode:string,branchId:string,role:string) =>
    (await api.put('/subscriptions/users/'+membershipId+'/applications/'+applicationCode+'/branches/'+branchId+'/role',{role})).data,
  revoke: async (membershipId:string,applicationCode:string,branchId:string) =>
    (await api.delete('/subscriptions/users/'+membershipId+'/applications/'+applicationCode+'/branches/'+branchId+'/role')).data,
};

export const subscriptionService = {
  subscriptions: async () => (await api.get('/subscriptions/applications')).data,
  auditEvents: async (take=100) => (await api.get('/subscriptions/audit-events',{params:{take}})).data,
  bundles: async () => (await api.get('/customer/subscription-bundles')).data,
  configureBranch: async (applicationCode:string,branchId:string,body:{isEnabled:boolean;features:string[]}) =>
    (await api.put('/subscriptions/applications/'+applicationCode+'/branches/'+branchId,body)).data,
  createCheckout: async (bundleCode:string,branchIds:string[],idempotencyKey:string) =>
    (await api.post('/customer/subscription-checkouts',{bundleCode,idempotencyKey,branchIds})).data,
  getCheckout: async (checkoutId:string) => (await api.get('/customer/subscription-checkouts/'+checkoutId)).data,
};

export type BranchRecord={id:string;name:string;code:string;address:{addressLine1:string;addressLine2?:string|null;city:string;state:string;postalCode:string;countryCode:string};timeZoneId:string;isActive:boolean;businessHours:Array<{dayOfWeek:number;isClosed:boolean;opensAt?:string|null;closesAt?:string|null;closesNextDay:boolean}>};

export const branchAdminService={
  list:async()=>(await api.get<BranchRecord[]>('/branches/')).data,
  create:async(body:unknown)=>(await api.post('/branches/',body)).data,
  update:async(id:string,body:unknown)=>(await api.put('/branches/'+id,body)).data,
  setStatus:async(id:string,isActive:boolean)=>(await api.patch('/branches/'+id+'/status',{isActive})).data,
};
