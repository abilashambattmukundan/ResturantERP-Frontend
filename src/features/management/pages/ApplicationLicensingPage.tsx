import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { getApplicationAccess } from '../../../lib/identity';
import { openRazorpayCheckout } from '../../../lib/razorpay';
import { branchAdminService, organizationService, type SubscriptionCheckout } from '../services/management-api';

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
  const enabledCodes = useMemo(
    () => new Set((applications.data ?? []).filter((item) => item.isSubscriptionEffective).map((item) => item.applicationCode)),
    [applications.data],
  );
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
            <div className="feature-panel-heading"><div><h2>Signed installation interfaces</h2><p>Interfaces and capabilities in the verified deployment licence. These do not replace app subscription entitlements.</p></div></div>
            <div className="action-row">{item.interfaces.map(value => <span className="status-pill" key={value}>{value}</span>)}</div>
            <div className="section-heading"><div><h3>Installation capabilities</h3></div></div>
            <div className="action-row">{item.capabilities.map(value => <span className="status-pill" key={value}>{value}</span>)}</div>
          </section>
        </>
      )}

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Purchase or expand application access</h2><p>Choose a server-priced bundle and the branches that should receive its applications. Subscription activation occurs only after Razorpay's signed webhook is verified by the backend.</p></div></div>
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
            {selectedBundle && <p className="notice">The backend will calculate the final price from bundle {selectedBundle.code}. This is a one-time checkout; automatic recurring collection is not enabled.</p>}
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
