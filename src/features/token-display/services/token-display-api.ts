import { api, publicApi } from '../../../lib/api';
import { endpoints } from '../../../lib/endpoints';

export const tokenDisplayService = {
  branches: async (applicationCode: string) => (await api.get('/applications/' + applicationCode + '/branches')).data,
  tokenDisplayOrders: async (branchId: string) => (await api.get('/branches/' + branchId + '/token-display/active-orders')).data,
};
