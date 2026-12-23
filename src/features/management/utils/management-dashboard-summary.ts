import type { ApplicationAccess } from '../../../../lib/identity';

export type ManagementAccessSummary = {
  effectiveSubscriptions: number;
  enabledApplicationBranchGrants: number;
  effectiveApplicationCodes: string[];
};

/**
 * Produces counts only from the server-authoritative application access response.
 * A subscription is not treated as usable unless the API says it is effective;
 * branch grants are counted only when the branch is enabled by the backend.
 */
export function summarizeManagementAccess(
  applications: readonly ApplicationAccess[],
): ManagementAccessSummary {
  const effective = applications.filter((item) => item.isSubscriptionEffective);

  return {
    effectiveSubscriptions: effective.length,
    enabledApplicationBranchGrants: effective.reduce(
      (total, item) => total + item.branches.filter((branch) => branch.isEnabled).length,
      0,
    ),
    effectiveApplicationCodes: effective.map((item) => item.applicationCode),
  };
}
