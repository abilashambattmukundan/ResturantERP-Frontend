import { useManagementOrganization } from '../hooks/use-management-organization';
import { apiErrorMessage } from '../../../lib/api';

type Organization = { id: string; name: string; code: string; isActive: boolean; createdAtUtc?: string };
type License = { licenseKey?: string; status?: string; startsAtUtc?: string; expiresAtUtc?: string; maxBranches?: number; interfaces?: string[]; capabilities?: string[] };

export function OrganizationOverviewPage() {
  const { organization, license } = useManagementOrganization();
  const org = organization.data as Organization | undefined;
  const entitlement = license.data as License | undefined;
  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>ORGANIZATION ADMINISTRATION</div><h1>Organization profile</h1><p>Verified organization identity and license state returned by the Management API.</p></div><button className="subtle-action" onClick={()=>{void organization.refetch();void license.refetch();}}>Refresh</button></div>
    {organization.isError&&<div className="error-state">{apiErrorMessage(organization.error)}</div>}
    {license.isError&&<div className="error-state">{apiErrorMessage(license.error)}</div>}
    {organization.isLoading||license.isLoading?<div className="empty-state">Loading organization details…</div>:<>
      <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Organization identity</h2><p>Organization and tenant context are resolved by the authenticated API, not supplied by the browser.</p></div><span className="status-pill">{org?.isActive?'Active':'Inactive'}</span></div><div className="metric-grid"><article className="metric-card"><div className="metric-top"><span>Organization name</span></div><strong className="metric-text">{org?.name??'—'}</strong></article><article className="metric-card"><div className="metric-top"><span>Organization code</span></div><strong className="metric-text">{org?.code??'—'}</strong></article><article className="metric-card"><div className="metric-top"><span>Organization ID</span></div><strong className="metric-text">{org?.id??'—'}</strong></article></div></section>
      <section className="feature-panel"><div className="feature-panel-heading"><div><h2>License & application entitlements</h2><p>License configuration is server-authoritative and signature-validated.</p></div><span className="status-pill">{entitlement?.status??'Not reported'}</span></div><div className="metric-grid"><article className="metric-card"><div className="metric-top"><span>License key</span></div><strong className="metric-text">{entitlement?.licenseKey??'—'}</strong></article><article className="metric-card"><div className="metric-top"><span>Maximum branches</span></div><strong>{entitlement?.maxBranches??'—'}</strong></article><article className="metric-card"><div className="metric-top"><span>Expires</span></div><strong className="metric-text">{entitlement?.expiresAtUtc?new Date(entitlement.expiresAtUtc).toLocaleDateString():'—'}</strong></article></div><div className="section-heading"><div><h3>Enabled interfaces</h3></div></div><div className="action-row">{(entitlement?.interfaces??[]).map(item=><span className="status-pill" key={item}>{item}</span>)}</div><div className="section-heading"><div><h3>Capabilities</h3></div></div><div className="action-row">{(entitlement?.capabilities??[]).map(item=><span className="status-pill" key={item}>{item}</span>)}</div></section>
    </>}
  </div>;
}
