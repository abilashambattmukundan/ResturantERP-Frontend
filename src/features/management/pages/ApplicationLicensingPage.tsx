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

  const enabledCodes = new Set((applications.data ?? []).filter((item) => item.isAccessEffective).map((item) => item.applicationCode));
  const item = license.data;

  return (
    <div className="feature-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />COMMERCIAL ACCESS CONTROL</div>
          <h1>Applications & licences</h1>
          <p>Read-only view of the signed installation licence and effective application interfaces returned by the backend.</p>
        </div>
        <button className="subtle-action" onClick={() => { void license.refetch(); void applications.refetch(); }}>Refresh</button>
      </div>

      {license.isError && <div className="error-state">{apiErrorMessage(license.error)}</div>}
      {applications.isError && <div className="error-state">{apiErrorMessage(applications.error)}</div>}
      {license.isLoading || applications.isLoading ? <div className="empty-state">Loading signed licence and effective access…</div> : item && (
        <>
          <section className="feature-panel">
            <div className="feature-panel-heading">
              <div>
                <h2>Installation licence</h2>
                <p>Provisioner-issued licence signature is verified by the backend. The browser cannot alter interfaces or capabilities.</p>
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
            <div className="feature-panel-heading"><div><h2>Application access</h2><p>Access is derived from the signed licence interfaces and required capabilities, not a browser-managed subscription flag.</p></div></div>
            <div className="bundle-grid">
              {Object.entries(applicationLabels).map(([code, label]) => (
                <article className="bundle-card" key={code}>
                  <b>{label}</b>
                  <strong>{enabledCodes.has(code) ? 'Licensed & effective' : 'Not entitled'}</strong>
                  <small>{code}</small>
                </article>
              ))}
            </div>
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h2>Signed interfaces</h2><p>Interface identifiers from the verified installation licence.</p></div></div>
            <div className="action-row">{item.interfaces.map(value => <span className="status-pill" key={value}>{value}</span>)}</div>
            <div className="section-heading"><div><h3>Capabilities</h3></div></div>
            <div className="action-row">{item.capabilities.map(value => <span className="status-pill" key={value}>{value}</span>)}</div>
          </section>
        </>
      )}

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Subscription billing & branch-specific application roles</h2><p>These controls remain unavailable until their customer subscription lifecycle and app-scoped role APIs are implemented in the backend. Installation licensing is not represented as a recurring subscription, and this page will not simulate checkout or save unsupported entitlements.</p></div></div>
        <div className="notice">Provisioning, renewal, suspension and revocation are currently handled through the protected installation-licence workflow. No subscription checkout action is exposed here.</div>
      </section>
    </div>
  );
}
