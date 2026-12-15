import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { getApplicationAccess, getApplicationBranches } from './identity';

vi.mock('./api', () => ({ api: { get: vi.fn() } }));

describe('commercial application identity API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('loads commercial subscriptions rather than deriving them from the installation license', async () => {
    const subscriptions = [{
      applicationCode: 'pos',
      subscriptionStatus: 'Active',
      isSubscriptionEffective: true,
      features: ['order-checkout'],
      branches: [{ branchId: 'branch-1', isEnabled: true, role: 'Cashier', features: ['order-checkout'] }],
    }];
    vi.mocked(api.get).mockResolvedValue({ data: subscriptions } as never);

    await expect(getApplicationAccess()).resolves.toEqual(subscriptions);
    expect(api.get).toHaveBeenCalledWith('/me/applications');
    expect(api.get).not.toHaveBeenCalledWith('/organizations/current/license');
  });

  it('uses application-scoped branch discovery and preserves the branch role', async () => {
    vi.mocked(api.get)
      .mockResolvedValueOnce({
        data: [{
          applicationCode: 'pos',
          subscriptionStatus: 'Active',
          isSubscriptionEffective: true,
          features: ['order-checkout'],
          branches: [],
        }],
      } as never)
      .mockResolvedValueOnce({
        data: {
          application: 'pos',
          organizationId: 'org-1',
          branches: [{
            id: 'branch-1',
            name: 'Central',
            code: 'CTR',
            timeZoneId: 'Asia/Kolkata',
            role: 'Cashier',
            isEnabled: true,
            features: ['order-checkout'],
          }],
        },
      } as never);

    await expect(getApplicationBranches('pos')).resolves.toEqual([{
      id: 'branch-1',
      name: 'Central',
      code: 'CTR',
      timeZoneId: 'Asia/Kolkata',
      role: 'Cashier',
      isEnabled: true,
      features: ['order-checkout'],
    }]);
    expect(api.get).toHaveBeenNthCalledWith(1, '/me/applications');
    expect(api.get).toHaveBeenNthCalledWith(2, '/applications/pos/branches');
  });

  it('does not request branch data when the application subscription is inactive', async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: [{
        applicationCode: 'hrms',
        subscriptionStatus: 'Suspended',
        isSubscriptionEffective: false,
        features: [],
        branches: [],
      }],
    } as never);

    await expect(getApplicationBranches('hrms')).resolves.toEqual([]);
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/me/applications');
  });
});
