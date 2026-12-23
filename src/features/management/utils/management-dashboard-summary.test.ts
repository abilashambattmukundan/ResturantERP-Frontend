import { describe, expect, it } from 'vitest';
import type { ApplicationAccess } from '../../../../lib/identity';
import { summarizeManagementAccess } from './management-dashboard-summary';

const application = (
  applicationCode: string,
  isSubscriptionEffective: boolean,
  branches: Array<{ branchId: string; isEnabled: boolean }>,
): ApplicationAccess => ({
  applicationCode,
  subscriptionStatus: isSubscriptionEffective ? 'active' : 'expired',
  isSubscriptionEffective,
  features: [],
  branches: branches.map((branch) => ({
    ...branch,
    role: 'BranchManager',
    features: [],
  })),
});

describe('summarizeManagementAccess', () => {
  it('counts only effective subscriptions and enabled branch grants', () => {
    const applications = [
      application('management', true, [
        { branchId: 'branch-a', isEnabled: true },
        { branchId: 'branch-b', isEnabled: false },
      ]),
      application('pos', true, [
        { branchId: 'branch-a', isEnabled: true },
        { branchId: 'branch-b', isEnabled: true },
      ]),
      application('hrms', false, [
        { branchId: 'branch-a', isEnabled: true },
      ]),
    ];

    expect(summarizeManagementAccess(applications)).toEqual({
      effectiveSubscriptions: 2,
      enabledApplicationBranchGrants: 3,
      effectiveApplicationCodes: ['management', 'pos'],
    });
  });

  it('returns zero values for an empty access response', () => {
    expect(summarizeManagementAccess([])).toEqual({
      effectiveSubscriptions: 0,
      enabledApplicationBranchGrants: 0,
      effectiveApplicationCodes: [],
    });
  });

  it('does not count branch grants belonging to ineffective subscriptions', () => {
    const result = summarizeManagementAccess([
      application('operations', false, [
        { branchId: 'branch-a', isEnabled: true },
        { branchId: 'branch-b', isEnabled: true },
      ]),
    ]);

    expect(result.effectiveSubscriptions).toBe(0);
    expect(result.enabledApplicationBranchGrants).toBe(0);
    expect(result.effectiveApplicationCodes).toEqual([]);
  });
});
