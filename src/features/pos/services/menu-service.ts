import { api } from '../../../lib/api';
import type { OperationalMenu } from './pos-api';

export const posMenuService = {
  operationalMenu: async (branchId: string, channel: 'DineIn' | 'Takeaway' | 'Delivery') =>
    (await api.get<OperationalMenu>('/branches/' + branchId + '/operations/menu', { params: { channel } })).data,
};
