import { useQuery } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { getApplicationAccess } from '../../../lib/identity';
import { organizationService } from '../services/management-api';

type License = {
  id: string;
  licenseReference: string;
  status: string;
  isEffectiveNow: boolean;
  issuedAtUtc: string;
  validFromUtc: string;
  expiresAtUtc?: string | null;
  maxBranches: number;
  interfaces: string[];
  capabilities: string[];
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

export function ApplicationLicensingPage() {
  const license = useQuery({
    queryKey: ['management', 'installation-license'],
    queryFn: () => organizationService.license() as Promise<License>,
  });
  const applications = useQuery({
    queryKey: ['management', 'effective-application-access'],
    queryFn: getApplicationAccess,
  });

  const accessByCode = new Map((applications.data ?? []).map((item) => [item.applicationCode, item]));
  const item = license.data;

  return (
    <div className="feature-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />COMMERCIAL ACCESS CONTROL</div>
          <h1>Applications & licences</h1>
          <p>Read-only view of the signed installation licence and the independently managed commercial application subscriptions.</p>
        </div>
        <button className="subtle-action" onClick={() => { void license.refetch(); void applications.refetch(); }}>Refresh</button>
      </div>

      {license.isError && <div className="error-state">{apiErrorMessage(license.error)}</div>}
      {applications.isError && <div className="error-state">{apiErrorMessage(applications.error)}</div>}
      {license.isLoading || applications.isLoading ? <div className="empty-state">Loading installation licence and application subscriptions…</div> : item && (
        <>
          <section className="feature-panel">
            <div className="feature-panel-heading">
              <div>
                <h2>Installation licence</h2>
                <p>The provisioner-issued signature is verified by the backend. This is the deployment trust envelope, not the customer subscription ledger.</p>
              </div>
              <span className="status-pill">{item.status}</span>
            </div>
            <div className="metric-grid">
              <article className="metric-card"><div className="metric-top"><span>Licence reference</span></div><strong className="metric-text">{item.licenseReference}</strong></article>
              <article className="metric-card"><div className="metric-top"><span>Effective now</span></div><strong>{item.isEffectiveNow ? 'Yes' : 'No'}</strong></article>
              <article className="metric-card"><div className="metric-top"><span>Branch limit</span></div><strong>{item.maxBranches}</strong></article>
              <article className="metric-card"><div className="metric-top"><span>Valid from</span></div><strong className="metric-text">{new Date(item.validFromUtc).toLocaleDateString()}</strong></article>
              <article className="metric-card"><div className="metric-top"><span>Expires</span></div><strong className="metric-text">{item.expiresAtUtc ? new Date(item.expiresAtUtc).toLocaleDateString() : 'No expiry date'}</strong></article>
            </div>
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h2>Application subscriptions</h2><p>Each application has its own commercial lifecycle, effective state, feature entitlements and branch-level role assignments.</p></div></div>
            <div className="bundle-grid">
              {Object.entries(applicationLabels).map(([code, label]) => {
                const access = accessByCode.get(code);
                return (
                  <article className="bundle-card" key={code}>
                    <b>{label}</b>
                    <strong>{access?.isSubscriptionEffective ? 'Active & effective' : access?.subscriptionStatus ?? 'Not subscribed'}</strong>
                    <small>{code}</small>
                    {access && <small>{access.features.length} features · {access.branches.filter((branch) => branch.isEnabled).length} enabled branches</small>}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h2>Signed installation interfaces</h2><p>Interfaces and capabilities in the verified deployment licence. These do not replace app subscription entitlements.</p></div></div>
            <div className="action-row">{item.interfaces.map(value => <span className="status-pill" key={value}>{value}</span>)}</div>
            <div className="section-heading"><div><h3>Installation capabilities</h3></div></div>
            <div className="action-row">{item.capabilities.map(value => <span className="status-pill" key={value}>{value}</span>)}</div>
          </section>
        </>
      )}

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Subscription checkout and administration</h2><p>Customer checkout and subscription changes are not enabled in this frontend until the backend subscription APIs are merged, deployed and validated against the live payment gateway.</p></div></div>
        <div className="notice">No subscription payment, renewal or role change is simulated by this page. Use the protected backend administration workflow until the paired release is available.</div>
      </section>
    </div>
  );
}
