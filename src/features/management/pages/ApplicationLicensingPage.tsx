import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { getApplicationAccess } from '../../../lib/identity';
import { openRazorpayCheckout } from '../../../lib/razorpay';
import { branchAdminService, organizationService, type SubscriptionCheckout } from '../services/management-api';
import { RecurringSubscriptionPurchasePanel } from '../components/RecurringSubscriptionPurchasePanel';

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

const isFinalCheckoutStatus = (status?: string) =>
  status === 'provisioned' || status === 'failed';

export function ApplicationLicensingPage() {
  const [selectedBundleCode, setSelectedBundleCode] = useState('');
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>([]);
  const [checkoutId, setCheckoutId] = useState('');
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [selectedEntitlementApp, setSelectedEntitlementApp] = useState('');
  const [selectedEntitlementBranch, setSelectedEntitlementBranch] = useState('');
  const [entitlementEnabled, setEntitlementEnabled] = useState(false);
  const [entitlementFeatures, setEntitlementFeatures] = useState<string[]>([]);
  const queryClient = useQueryClient();

  const license = useQuery({
    queryKey: ['management', 'installation-license'],
    queryFn: () => organizationService.license() as Promise<License>,
  });
  const applications = useQuery({
    queryKey: ['management', 'effective-application-access'],
    queryFn: getApplicationAccess,
  });
  const bundles = useQuery({
    queryKey: ['management', 'subscription-bundles'],
    queryFn: organizationService.subscriptionBundles,
  });
  const branches = useQuery({
    queryKey: ['management', 'subscription-branch-options'],
    queryFn: branchAdminService.list,
  });
  const adminSubscriptions = useQuery({
    queryKey: ['management', 'application-subscriptions'],
    queryFn: organizationService.applicationSubscriptions,
  });
  const branchEntitlements = useQuery({
    queryKey: ['management', 'application-branch-entitlements', selectedEntitlementApp],
    queryFn: () => organizationService.applicationBranchEntitlements(selectedEntitlementApp),
    enabled: Boolean(selectedEntitlementApp),
  });
  const accessAudit = useQuery({
    queryKey: ['management', 'application-access-audit'],
    queryFn: () => organizationService.applicationAccessAuditEvents(25),
  });
  const checkout = useQuery({
    queryKey: ['management', 'subscription-checkout', checkoutId],
    queryFn: () => organizationService.subscriptionCheckout(checkoutId),
    enabled: Boolean(checkoutId),
    refetchInterval: (query) => isFinalCheckoutStatus(query.state.data?.status) ? false : 3000,
  });

  const createCheckout = useMutation({
    mutationFn: () => organizationService.createSubscriptionCheckout({
      bundleCode: selectedBundleCode,
      idempotencyKey: crypto.randomUUID(),
      branchIds: selectedBranchIds,
    }),
    onSuccess: async (created: SubscriptionCheckout) => {
      setCheckoutId(created.id);
      setCheckoutMessage('Checkout created. Complete payment in the secure Razorpay window; access is enabled only after the signed server webhook verifies payment.');
      if (!created.providerOrderId || !created.gatewayKeyId) {
        setCheckoutMessage('Checkout was created, but the payment gateway did not return its public order details. Contact the administrator before retrying.');
        return;
      }
      try {
        await openRazorpayCheckout({
          key: created.gatewayKeyId,
          orderId: created.providerOrderId,
          amount: created.amount,
          currency: created.currencyCode,
          name: 'RestaurantERP',
          description: created.bundleCode + ' subscription',
          onSuccess: () => setCheckoutMessage('Payment response received. Waiting for server-side payment verification and subscription provisioning…'),
        });
      } catch (reason) {
        setCheckoutMessage(apiErrorMessage(reason));
      }
    },
    onError: (reason) => setCheckoutMessage(apiErrorMessage(reason)),
  });

  const configureBranch = useMutation({
    mutationFn: () => organizationService.configureApplicationBranch(
      selectedEntitlementApp, selectedEntitlementBranch,
      { isEnabled: entitlementEnabled, features: entitlementFeatures },
    ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['management', 'application-branch-entitlements', selectedEntitlementApp] }),
        queryClient.invalidateQueries({ queryKey: ['management', 'effective-application-access'] }),
        queryClient.invalidateQueries({ queryKey: ['identity', 'application-access'] }),
      ]);
    },
  });
  const cancelSubscription = useMutation({
    mutationFn: () => organizationService.cancelApplicationSubscription(selectedEntitlementApp),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['management', 'application-subscriptions'] }),
        queryClient.invalidateQueries({ queryKey: ['management', 'effective-application-access'] }),
      ]);
    },
  });

  useEffect(() => {
    if (adminSubscriptions.data?.length && !selectedEntitlementApp)
      setSelectedEntitlementApp(adminSubscriptions.data[0].applicationCode);
  }, [adminSubscriptions.data, selectedEntitlementApp]);

  useEffect(() => {
    if (branches.data?.length && !selectedEntitlementBranch)
      setSelectedEntitlementBranch(branches.data[0].id);
  }, [branches.data, selectedEntitlementBranch]);

  const selectedAdminSubscription = adminSubscriptions.data?.find(item => item.applicationCode === selectedEntitlementApp);
  const selectedBranchEntitlement = branchEntitlements.data?.find(item => item.branchId === selectedEntitlementBranch);

  useEffect(() => {
    setEntitlementEnabled(selectedBranchEntitlement?.isEnabled ?? false);
    setEntitlementFeatures(selectedBranchEntitlement?.features ?? selectedAdminSubscription?.features ?? []);
  }, [selectedEntitlementApp, selectedEntitlementBranch, selectedBranchEntitlement, selectedAdminSubscription]);

  useEffect(() => {
    if (bundles.data?.length && !selectedBundleCode) setSelectedBundleCode(bundles.data[0].code);
  }, [bundles.data, selectedBundleCode]);

  useEffect(() => {
    if (branches.data?.length) {
      setSelectedBranchIds(current => current.filter(id => branches.data!.some(branch => branch.id === id)));
    } else {
      setSelectedBranchIds([]);
    }
  }, [branches.data]);

  const accessByCode = new Map((applications.data ?? []).map((item) => [item.applicationCode, item]));
  const selectedBundle = bundles.data?.find(item => item.code === selectedBundleCode);
  const item = license.data;

  return (
    <div className="feature-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />COMMERCIAL ACCESS CONTROL</div>
          <h1>Applications & licences</h1>
          <p>Installation trust, independent application subscriptions, branch entitlements and verified checkout.</p>
        </div>
        <button className="subtle-action" onClick={() => { void license.refetch(); void applications.refetch(); void bundles.refetch(); }}>Refresh</button>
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
            <div className="feature-panel-heading"><div><h2>Application subscriptions</h2><p>Each application has an independent commercial lifecycle, features and branch-level role assignments.</p></div></div>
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
            <div className="feature-panel-heading"><div><h2>Subscription administration</h2><p>Manage each application lifecycle and enable it for selected active branches. The backend validates branch ownership and feature subsets.</p></div></div>
            {adminSubscriptions.isLoading ? <div className="empty-state">Loading application subscriptions…</div> : adminSubscriptions.isError ? <div className="error-state">{apiErrorMessage(adminSubscriptions.error)}</div> : !adminSubscriptions.data?.length ? <div className="empty-state">No application subscriptions have been provisioned yet.</div> : (
              <>
                <div className="form-grid">
                  <label>Application subscription<select value={selectedEntitlementApp} onChange={event => { setSelectedEntitlementApp(event.target.value); setEntitlementEnabled(false); setEntitlementFeatures([]); }}>{adminSubscriptions.data.map(subscription=><option key={subscription.applicationCode} value={subscription.applicationCode}>{applicationLabels[subscription.applicationCode] ?? subscription.applicationCode} · {subscription.status}</option>)}</select></label>
                  <label>Branch<select value={selectedEntitlementBranch} onChange={event => setSelectedEntitlementBranch(event.target.value)}>{(branches.data ?? []).map(branch=><option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
                </div>
                {selectedAdminSubscription && (
                  <div className="notice" role="status">
                    Status: {selectedAdminSubscription.status} · Current period ends {new Date(selectedAdminSubscription.currentPeriodEndsAtUtc).toLocaleDateString()} · Automatic renewal: {selectedAdminSubscription.autoRenew ? 'Enabled' : 'Disabled'}.
                    {selectedAdminSubscription.autoRenew
                      ? ' This subscription is linked to recurring provider billing. Use the recurring contract controls to change renewal or cancellation.'
                      : ' This subscription does not currently request automatic renewal.'}
                  </div>
                )}
                <label className="check-option"><input type="checkbox" checked={entitlementEnabled} onChange={event=>setEntitlementEnabled(event.target.checked)}/> Enable this application for the selected branch</label>
                <div className="branch-checks">
                  {(selectedAdminSubscription?.features ?? []).map(feature=><label className="check-option" key={feature}><input type="checkbox" checked={entitlementFeatures.includes(feature)} onChange={event=>setEntitlementFeatures(current=>event.target.checked?[...current,feature]:current.filter(value=>value!==feature))}/>{feature}</label>)}
                </div>
                <div className="action-row">
                  <button className="primary-action" disabled={!selectedEntitlementApp || !selectedEntitlementBranch || !selectedAdminSubscription?.isEffectiveNow || configureBranch.isPending} onClick={()=>configureBranch.mutate()}>{configureBranch.isPending?'Saving branch access…':'Save branch entitlement'}</button>
                  <button className="subtle-action" disabled={!selectedEntitlementApp || selectedEntitlementApp === 'management' || selectedAdminSubscription?.autoRenew === true || cancelSubscription.isPending || ['cancelled','expired'].includes(selectedAdminSubscription?.status.toLowerCase() ?? '')} onClick={()=>{if(window.confirm('Cancel this manual application subscription? Its branch access will be disabled by the backend.'))cancelSubscription.mutate();}}>{cancelSubscription.isPending?'Cancelling…':selectedEntitlementApp === 'management'?'Management is the admin control plane':selectedAdminSubscription?.autoRenew ? 'Manage recurring contract separately' : 'Cancel manual subscription'}</button>
                </div>
                {configureBranch.isError && <p className="error-text">{apiErrorMessage(configureBranch.error)}</p>}
                {selectedAdminSubscription?.autoRenew && (
                  <p className="notice" role="status">
                    The recurring billing contract controls renewal and cancellation. This manual cancellation action is disabled so it cannot revoke paid access while the provider mandate remains active.
                  </p>
                )}
                {cancelSubscription.isError && <p className="error-text">{apiErrorMessage(cancelSubscription.error)}</p>}
              </>
            )}
            <div className="section-heading"><div><h3>Recent access audit</h3></div><button className="subtle-action" onClick={()=>void accessAudit.refetch()}>Refresh audit</button></div>
            {accessAudit.isError ? <div className="error-state">{apiErrorMessage(accessAudit.error)}</div> : accessAudit.isLoading ? <div className="empty-state">Loading access audit…</div> : <div className="table-wrap"><table className="data-table"><thead><tr><th>Time</th><th>Action</th><th>Outcome</th><th>Application / detail</th></tr></thead><tbody>{(accessAudit.data ?? []).length===0?<tr><td colSpan={4}>No access events recorded.</td></tr>:(accessAudit.data as Array<{id:string;occurredAtUtc:string;action:string;outcome:string;detail?:string|null}>).map(event=><tr key={event.id}><td>{new Date(event.occurredAtUtc).toLocaleString()}</td><td>{event.action}</td><td>{event.outcome}</td><td>{event.detail ?? '—'}</td></tr>)}</tbody></table></div>}
          </section>

          <section className="feature-panel">
            <div className="feature-panel-heading"><div><h2>Signed installation interfaces</h2><p>Interfaces and capabilities in the verified deployment licence. These do not replace app subscription entitlements.</p></div></div>
            <div className="action-row">{item.interfaces.map(value => <span className="status-pill" key={value}>{value}</span>)}</div>
            <div className="section-heading"><div><h3>Installation capabilities</h3></div></div>
            <div className="action-row">{item.capabilities.map(value => <span className="status-pill" key={value}>{value}</span>)}</div>
          </section>
        </>
      )}

      <RecurringSubscriptionPurchasePanel />

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>One-time application checkout</h2><p>Use this one-time payment flow only for manual application purchases. Automatic renewals are available in the recurring subscription section above.</p></div></div>
        {bundles.isLoading ? <div className="empty-state">Loading available bundles…</div> : bundles.isError ? <div className="error-state">{apiErrorMessage(bundles.error)}</div> : !bundles.data?.length ? <div className="empty-state">No active subscription bundles are currently available.</div> : (
          <>
            <div className="bundle-grid">
              {bundles.data.map(bundle => (
                <label className={'bundle-card' + (selectedBundleCode === bundle.code ? ' bundle-selected' : '')} key={bundle.code}>
                  <input type="radio" name="subscription-bundle" checked={selectedBundleCode === bundle.code} onChange={() => setSelectedBundleCode(bundle.code)} />
                  <b>{bundle.name}</b>
                  <strong>{new Intl.NumberFormat('en-IN', { style: 'currency', currency: bundle.currencyCode }).format(bundle.priceAmount)}</strong>
                  <small>{bundle.billingCycle} · {bundle.code}</small>
                  <span>{bundle.applications.map(app => applicationLabels[app.applicationCode] ?? app.applicationCode).join(' · ')}</span>
                </label>
              ))}
            </div>
            <div className="feature-panel-heading"><div><h3>Branches</h3><p>At least one active branch is required for checkout.</p></div></div>
            {branches.isLoading ? <div className="empty-state">Loading branches…</div> : branches.isError ? <div className="error-state">{apiErrorMessage(branches.error)}</div> : (
              <div className="branch-checks">
                {(branches.data ?? []).map(branch => (
                  <label className="check-option" key={branch.id}>
                    <input type="checkbox" checked={selectedBranchIds.includes(branch.id)} onChange={event => setSelectedBranchIds(current => event.target.checked ? [...current, branch.id] : current.filter(id => id !== branch.id))} />
                    {branch.name} ({branch.code})
                  </label>
                ))}
              </div>
            )}
            {selectedBundle && <p className="notice">The backend will calculate the final price from bundle {selectedBundle.code}. This is a single payment and does not create an automatic recurring mandate.</p>}
            <button className="primary-action" disabled={!selectedBundleCode || selectedBranchIds.length === 0 || createCheckout.isPending || branches.isLoading} onClick={() => createCheckout.mutate()}>
              {createCheckout.isPending ? 'Creating secure checkout…' : 'Continue to secure payment'}
            </button>
          </>
        )}
        {checkoutMessage && <p className="form-message" role="status">{checkoutMessage}</p>}
        {checkout.isError && <div className="error-state">{apiErrorMessage(checkout.error)}</div>}
        {checkout.data && (
          <div className="checkout-status">
            <b>Checkout {checkout.data.id}</b>
            <span>{checkout.data.status}</span>
            <small>{checkout.data.status === 'provisioned' ? 'Payment verified and application subscriptions provisioned.' : checkout.data.status === 'failed' ? 'Payment failed. Start a new checkout with a fresh idempotency key.' : 'Waiting for the payment webhook and atomic entitlement provisioning.'}</small>
          </div>
        )}
      </section>
    </div>
  );
}
