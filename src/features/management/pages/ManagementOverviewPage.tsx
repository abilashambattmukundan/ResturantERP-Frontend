import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Layers3,
  RefreshCw,
  ShieldCheck,
  Store,
  Users,
} from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { getApplicationAccess, getBranches, type ApplicationAccess, type BranchChoice } from '../../../lib/identity';
import { useManagementOrganization } from '../hooks/use-management-organization';
import { summarizeManagementAccess } from '../utils/management-dashboard-summary';

type Organization = {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
};

type InstallationLicense = {
  status: string;
  isEffectiveNow: boolean;
  expiresAtUtc?: string | null;
  maxBranches?: number;
};

const applicationLabels: Record<string, string> = {
  management: 'Management',
  pos: 'Point of Sale',
  waiter: 'Waiter Service',
  kitchen: 'Kitchen Display',
  'token-display': 'Token Display',
  'online-ordering': 'Online Ordering',
  operations: 'Operations',
  hrms: 'HRMS',
};

function displayDate(value?: string | null): string {
  if (!value) return 'Not reported';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Invalid date reported'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  error,
  loading,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: ReactNode;
  error?: string;
  loading?: boolean;
}) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <strong>{loading ? 'Loading…' : value}</strong>
      <small>{error ?? detail}</small>
    </article>
  );
}

export function ManagementOverviewPage() {
  const { organization, license } = useManagementOrganization();
  const branches = useQuery<BranchChoice[]>({
    queryKey: ['management', 'overview', 'branches'],
    queryFn: getBranches,
    staleTime: 30_000,
  });
  const applications = useQuery<ApplicationAccess[]>({
    queryKey: ['management', 'overview', 'application-access'],
    queryFn: getApplicationAccess,
    staleTime: 30_000,
  });

  const org = organization.data as Organization | undefined;
  const installation = license.data as InstallationLicense | undefined;
  const accessSummary = summarizeManagementAccess(applications.data ?? []);
  const refresh = () => {
    void Promise.all([
      organization.refetch(),
      license.refetch(),
      branches.refetch(),
      applications.refetch(),
    ]);
  };

  const shortcuts = [
    { id: 'organizations', label: 'Organization profile', description: 'Verified organization and installation details.', icon: <Building2 size={18} /> },
    { id: 'branches', label: 'Branches', description: 'Manage branch records and service locations.', icon: <Store size={18} /> },
    { id: 'users', label: 'Staff and access', description: 'Manage staff identities, roles and branch grants.', icon: <Users size={18} /> },
    { id: 'applications', label: 'Applications and licences', description: 'Review subscriptions and branch entitlements.', icon: <Layers3 size={18} /> },
    { id: 'catalogue', label: 'Menu and catalogue', description: 'Maintain products, categories and pricing.', icon: <Activity size={18} /> },
    { id: 'dining', label: 'Dining configuration', description: 'Configure dining areas and tables.', icon: <CalendarClock size={18} /> },
  ];

  const isLoading = organization.isLoading || license.isLoading;
  const organizationError = organization.isError ? apiErrorMessage(organization.error) : undefined;
  const licenseError = license.isError ? apiErrorMessage(license.error) : undefined;
  const branchError = branches.isError ? apiErrorMessage(branches.error) : undefined;
  const accessError = applications.isError ? apiErrorMessage(applications.error) : undefined;

  return (
    <div className="dashboard-page management-dashboard">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />MANAGEMENT COMMAND</div>
          <h1>{org?.name ?? 'Management workspace'}</h1>
          <p className="welcome-copy">
            Verified organization, branch and application-access information from the customer API.
          </p>
        </div>
        <button className="subtle-action" type="button" onClick={refresh}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh data
        </button>
      </div>

      {(organizationError || licenseError || branchError || accessError) && (
        <div className="error-state" role="alert">
          Some Management information could not be loaded. Other sections remain available where their APIs responded.
        </div>
      )}

      <section className="management-identity-panel" aria-label="Organization status">
        <div>
          <span className="section-overline">CURRENT ORGANIZATION</span>
          <h2>{org?.name ?? (organization.isLoading ? 'Loading organization…' : 'Organization unavailable')}</h2>
          <p>{org?.code ? 'Organization code: ' + org.code : 'The organization code was not returned.'}</p>
        </div>
        <span className={'status-pill ' + (org?.isActive ? 'status-active' : '')}>
          {org ? (org.isActive ? 'Active organization' : 'Inactive organization') : 'Status unavailable'}
        </span>
      </section>

      <div className="metric-grid management-metrics">
        <MetricCard
          label="Management branches"
          value={branches.isError ? '—' : branches.data?.length ?? '—'}
          detail="Enabled branches available to this Management account."
          icon={<Store size={17} />}
          error={branchError}
          loading={branches.isLoading}
        />
        <MetricCard
          label="Effective applications"
          value={applications.isError ? '—' : accessSummary.effectiveSubscriptions}
          detail="Subscriptions confirmed effective by the backend."
          icon={<Layers3 size={17} />}
          error={accessError}
          loading={applications.isLoading}
        />
        <MetricCard
          label="Enabled app / branch grants"
          value={applications.isError ? '—' : accessSummary.enabledApplicationBranchGrants}
          detail="Enabled branch grants across effective applications."
          icon={<CheckCircle2 size={17} />}
          error={accessError}
          loading={applications.isLoading}
        />
        <MetricCard
          label="Installation licence"
          value={license.isError ? '—' : installation?.status ?? 'Not reported'}
          detail={installation?.isEffectiveNow ? 'Signature-verified and effective now.' : 'The installation licence is not currently effective.'}
          icon={<ShieldCheck size={17} />}
          error={licenseError}
          loading={license.isLoading}
        />
      </div>

      <section className="feature-panel">
        <div className="feature-panel-heading">
          <div>
            <h2>Application access</h2>
            <p>Only server-authoritative subscription and branch-grant values are shown here.</p>
          </div>
          <Link className="table-action" to="/modules/applications">Manage access</Link>
        </div>
        {applications.isLoading ? (
          <div className="empty-state">Loading application access…</div>
        ) : applications.isError ? (
          <div className="error-state">{accessError}</div>
        ) : !applications.data?.length ? (
          <div className="empty-state">The API returned no application access records for this account.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Application</th><th>Subscription</th><th>Enabled branches</th><th>Access</th></tr>
              </thead>
              <tbody>
                {applications.data.map((item) => (
                  <tr key={item.applicationCode}>
                    <td><b>{applicationLabels[item.applicationCode] ?? item.applicationCode}</b></td>
                    <td>{item.subscriptionStatus}</td>
                    <td>{item.branches.filter((branch) => branch.isEnabled).length}</td>
                    <td><span className="status-pill">{item.isSubscriptionEffective ? 'Effective' : 'Not effective'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="feature-panel">
        <div className="feature-panel-heading">
          <div>
            <h2>Installation and branch context</h2>
            <p>Deployment trust is separate from commercial application subscriptions.</p>
          </div>
        </div>
        <div className="metric-grid">
          <article className="metric-card">
            <div className="metric-top"><span>Licence expiry</span></div>
            <strong className="metric-text">{license.isError ? '—' : displayDate(installation?.expiresAtUtc)}</strong>
          </article>
          <article className="metric-card">
            <div className="metric-top"><span>Maximum branches</span></div>
            <strong>{license.isError ? '—' : installation?.maxBranches ?? 'Not reported'}</strong>
          </article>
          <article className="metric-card">
            <div className="metric-top"><span>Branch access</span></div>
            <strong>{branches.isError ? '—' : branches.data?.length ?? '—'}</strong>
            <small>{branches.error ? branchError : 'Resolved by the Management application branch-access endpoint.'}</small>
          </article>
        </div>
      </section>

      <section className="section-heading modules-heading">
        <div><div className="section-overline">MANAGEMENT TOOLKIT</div><h2>Administration shortcuts</h2><p>Open an existing authenticated Management workflow.</p></div>
        <span className="module-count">{shortcuts.length} WORKSPACES</span>
      </section>
      <div className="module-grid">
        {shortcuts.map((shortcut) => (
          <Link className="module-card" to={'/modules/' + shortcut.id} key={shortcut.id}>
            <span className="module-symbol symbol-violet">{shortcut.icon}</span>
            <span className="module-card-copy"><span className="module-group">MANAGEMENT</span><h3>{shortcut.label}</h3><p>{shortcut.description}</p></span>
            <span className="module-arrow"><ArrowUpRight size={16} /></span>
          </Link>
        ))}
      </div>

      {isLoading && <span className="sr-only" role="status">Loading Management dashboard data.</span>}
    </div>
  );
}
