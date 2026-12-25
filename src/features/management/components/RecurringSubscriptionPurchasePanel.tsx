import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import {
  openRazorpaySubscriptionCheckout,
  type RazorpaySubscriptionCheckoutResponse,
} from '../../../lib/razorpay';
import {
  organizationService,
  type CommercialRecurringContract,
} from '../services/management-api';

const currency = (amountMinor: number, currencyCode: string) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currencyCode,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);

export function RecurringSubscriptionPurchasePanel() {
  const queryClient = useQueryClient();
  const [bundleCode, setBundleCode] = useState('');
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [totalCount, setTotalCount] = useState(12);
  const [authorizationId, setAuthorizationId] = useState(() => crypto.randomUUID());
  const [purchase, setPurchase] = useState<{
    contract: CommercialRecurringContract;
    razorpayPublicKeyId: string;
  } | null>(null);
  const [callback, setCallback] = useState<RazorpaySubscriptionCheckoutResponse | null>(null);
  const [message, setMessage] = useState('');

  const context = useQuery({
    queryKey: ['management', 'recurring-purchase-context'],
    queryFn: organizationService.recurringPurchaseContext,
    refetchOnWindowFocus: true,
  });
  const bundles = useQuery({
    queryKey: ['management', 'recurring-subscription-bundles'],
    queryFn: organizationService.recurringSubscriptionBundles,
  });
  const contracts = useQuery({
    queryKey: ['management', 'recurring-subscription-contracts'],
    queryFn: organizationService.recurringContracts,
    refetchOnWindowFocus: true,
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (bundles.data?.length && !bundleCode)
      setBundleCode(bundles.data[0].code);
  }, [bundles.data, bundleCode]);

  const selectedBundle = bundles.data?.find(item => item.code === bundleCode);
  const activeBranches = (context.data?.branches ?? []).filter(branch => branch.isActive);

  const createPurchase = useMutation({
    mutationFn: () => {
      if (!context.data?.canPurchase)
        throw new Error('Branch roster synchronization is not ready for recurring checkout.');
      if (!bundleCode || branchIds.length === 0)
        throw new Error('Choose a subscription bundle and at least one active branch.');
      if (!Number.isInteger(totalCount) || totalCount < 1 || totalCount > 1200)
        throw new Error('Subscription cycles must be between 1 and 1200.');

      return organizationService.createRecurringPurchase({
        authorizationId,
        bundleCode,
        branchIds,
        branchRosterRevision: context.data.branchRosterRevision,
        totalCount,
      });
    },
    onSuccess: async result => {
      setPurchase(result);
      setCallback(null);
      await queryClient.invalidateQueries({ queryKey: ['management', 'recurring-subscription-contracts'] });
      setMessage(
        'Recurring subscription created. Complete the secure Razorpay subscription checkout. Access remains unchanged until the signed provider webhook is processed.',
      );
      if (!result.contract.providerSubscriptionId) {
        setMessage('The recurring contract was saved but the provider subscription reference is unavailable. Do not create another purchase; contact the administrator.');
        return;
      }
      await launchCheckout(result);
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const verifyCallback = useMutation({
    mutationFn: (response: RazorpaySubscriptionCheckoutResponse) => {
      if (!purchase?.contract.providerSubscriptionId ||
          response.razorpay_subscription_id !== purchase.contract.providerSubscriptionId) {
        throw new Error('The checkout callback subscription does not match the server-created contract.');
      }

      return organizationService.verifyRecurringCheckout({
        authorizationId: crypto.randomUUID(),
        paymentId: response.razorpay_payment_id,
        providerSubscriptionId: response.razorpay_subscription_id,
        razorpaySignature: response.razorpay_signature,
      });
    },
    onSuccess: async result => {
      setMessage(
        result.verified
          ? 'Checkout response signature verified by the server. Waiting for Razorpay’s signed subscription webhook before enabling or extending application access.'
          : 'Checkout response could not be verified. Application access has not changed.',
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['management', 'application-subscriptions'] }),
        queryClient.invalidateQueries({ queryKey: ['management', 'effective-application-access'] }),
        queryClient.invalidateQueries({ queryKey: ['identity', 'application-access'] }),
        queryClient.invalidateQueries({ queryKey: ['management', 'recurring-purchase-context'] }),
        queryClient.invalidateQueries({ queryKey: ['management', 'recurring-subscription-contracts'] }),
      ]);
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const cancelRecurring = useMutation({
    mutationFn: (contractId: string) =>
      organizationService.cancelRecurringContract(contractId, { cancelAtCycleEnd: true }),
    onSuccess: async () => {
      setMessage('Cancellation at the end of the current billing period has been requested. The final status will follow Razorpay’s signed webhook.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['management', 'recurring-subscription-contracts'] }),
        queryClient.invalidateQueries({ queryKey: ['management', 'application-subscriptions'] }),
      ]);
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  async function launchCheckout(
    value: NonNullable<typeof purchase>,
  ) {
    const subscriptionId = value.contract.providerSubscriptionId;
    if (!subscriptionId) return;
    try {
      await openRazorpaySubscriptionCheckout({
        key: value.razorpayPublicKeyId,
        subscriptionId,
        name: 'RestaurantERP',
        description: value.contract.bundleCode + ' recurring subscription',
        onSuccess: response => {
          setCallback(response);
          setMessage('Razorpay returned a checkout response. Verifying the signature with the server…');
          verifyCallback.mutate(response);
        },
        onDismiss: () => setMessage('Checkout was closed. The recurring contract remains available; reopen the secure checkout to continue.'),
      });
    } catch (error) {
      setMessage(apiErrorMessage(error));
    }
  }

  const canCreate = Boolean(
    context.data?.canPurchase &&
    selectedBundle &&
    branchIds.length > 0 &&
    Number.isInteger(totalCount) &&
    totalCount >= 1 &&
    totalCount <= 1200 &&
    !createPurchase.isPending &&
    !purchase,
  );

  return (
    <section className="feature-panel recurring-purchase-panel">
      <div className="feature-panel-heading">
        <div>
          <h2>Recurring subscription</h2>
          <p>Start a provider-backed subscription for selected branches. Price, plan and access are validated by the server.</p>
        </div>
        <span className="status-pill">{context.data?.delivery.isSynchronized ? 'Roster synchronized' : 'Sync check'}</span>
      </div>

      {context.isLoading || bundles.isLoading ? (
        <div className="empty-state">Loading subscription options and branch synchronization status…</div>
      ) : context.isError ? (
        <div className="error-state">{apiErrorMessage(context.error)}</div>
      ) : bundles.isError ? (
        <div className="error-state">{apiErrorMessage(bundles.error)}</div>
      ) : (
        <>
          {context.data && (
            <div className={'recurring-sync-state' + (context.data.canPurchase ? ' is-ready' : ' is-waiting')}>
              <div>
                <strong>{context.data.canPurchase ? 'Branch roster is ready' : 'Branch synchronization required'}</strong>
                <span>
                  Revision {context.data.branchRosterRevision} · Acknowledged {context.data.delivery.lastAcknowledgedRevision} · {context.data.delivery.pendingMessages} pending
                </span>
              </div>
              {!context.data.delivery.isAvailable && <small>No provisioner acknowledgement is available yet.</small>}
              {context.data.delivery.isDeadLettered && <small>Roster delivery needs administrator attention before checkout.</small>}
              {!context.data.delivery.isSynchronized && !context.data.delivery.isDeadLettered && <small>Checkout is disabled until the provisioner acknowledges the latest branch revision.</small>}
            </div>
          )}

          <section className="recurring-contract-history">
            <div className="section-heading">
              <div>
                <h3>Recurring contract history</h3>
                <p>Provider-confirmed lifecycle status and paid-through dates.</p>
              </div>
              <button className="subtle-action" onClick={() => void contracts.refetch()}>Refresh contracts</button>
            </div>
            {contracts.isLoading ? (
              <div className="empty-state">Loading recurring contracts…</div>
            ) : contracts.isError ? (
              <div className="error-state">{apiErrorMessage(contracts.error)}</div>
            ) : !contracts.data?.length ? (
              <div className="empty-state">No recurring contracts have been created for this installation.</div>
            ) : (
              <div className="recurring-history-list">
                {contracts.data.map(contract => {
                  const terminal = ['cancelled', 'completed', 'expired'].includes(contract.status.toLowerCase());
                  const cancellable = contract.autoRenew &&
                    !contract.cancelAtCycleEnd &&
                    !terminal &&
                    !['creating', 'pending-authentication'].includes(contract.status.toLowerCase()) &&
                    Boolean(contract.providerSubscriptionId);
                  return (
                    <article className="recurring-history-card" key={contract.id}>
                      <div className="recurring-contract-heading">
                        <div>
                          <span>{contract.bundleCode}</span>
                          <strong>{currency(contract.amountMinor, contract.currencyCode)} · {contract.totalCount} cycles</strong>
                        </div>
                        <span className="status-pill">{contract.status}</span>
                      </div>
                      <div className="management-detail-grid">
                        <div><span>Paid cycles</span><strong>{contract.paidCount} / {contract.totalCount}</strong></div>
                        <div><span>Branches</span><strong>{contract.branchIds.length}</strong></div>
                        <div><span>Paid through</span><strong>{contract.paidThroughUtc ? new Date(contract.paidThroughUtc).toLocaleDateString() : 'Not yet paid'}</strong></div>
                        <div><span>Next charge</span><strong>{contract.nextChargeAtUtc ? new Date(contract.nextChargeAtUtc).toLocaleDateString() : 'Not scheduled'}</strong></div>
                      </div>
                      {contract.cancelAtCycleEnd ? (
                        <p className="management-detail-readonly-note">Cancellation is scheduled for the end of the current billing period. Existing paid access remains controlled by the provider-confirmed paid-through date.</p>
                      ) : cancellable ? (
                        <button
                          className="subtle-action"
                          disabled={cancelRecurring.isPending}
                          onClick={() => {
                            if (window.confirm('Schedule this recurring subscription to cancel at the end of the current billing period?')) {
                              cancelRecurring.mutate(contract.id);
                            }
                          }}
                        >
                          {cancelRecurring.isPending ? 'Requesting cancellation…' : 'Cancel at period end'}
                        </button>
                      ) : (
                        <p className="management-detail-readonly-note">No customer cancellation action is available for this contract state.</p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {!bundles.data?.length ? (
            <div className="empty-state">No recurring subscription bundles are currently available.</div>
          ) : (
            <>
              <div className="bundle-grid recurring-bundle-grid">
                {bundles.data.map(bundle => (
                  <label
                    className={'bundle-card' + (bundleCode === bundle.code ? ' bundle-selected' : '')}
                    key={bundle.code}
                  >
                    <input
                      type="radio"
                      name="recurring-subscription-bundle"
                      value={bundle.code}
                      checked={bundleCode === bundle.code}
                      disabled={Boolean(purchase)}
                      onChange={() => {
                        setBundleCode(bundle.code);
                        setAuthorizationId(crypto.randomUUID());
                      }}
                    />
                    <b>{bundle.name}</b>
                    <strong>{new Intl.NumberFormat('en-IN', {
                      style: 'currency',
                      currency: bundle.currencyCode,
                    }).format(bundle.priceAmount)}</strong>
                    <small>{bundle.billingCycle} · {bundle.code}</small>
                    <span>{bundle.applications.map(app => app.applicationCode).join(' · ')}</span>
                  </label>
                ))}
              </div>

              <div className="recurring-purchase-fields">
                <div className="recurring-purchase-field">
                  <label htmlFor="recurring-total-count">Billing cycles</label>
                  <input
                    id="recurring-total-count"
                    type="number"
                    min={1}
                    max={1200}
                    step={1}
                    value={totalCount}
                    disabled={Boolean(purchase)}
                    onChange={event => {
                      setTotalCount(Number(event.target.value));
                      setAuthorizationId(crypto.randomUUID());
                    }}
                  />
                  <small>Choose between 1 and 1,200 provider billing cycles.</small>
                </div>
                <div className="recurring-purchase-field">
                  <span className="recurring-field-label">Branch roster</span>
                  <strong>Revision {context.data?.branchRosterRevision ?? '—'}</strong>
                  <small>The server will reject a stale selection automatically.</small>
                </div>
              </div>

              <div className="section-heading">
                <div>
                  <h3>Branches included</h3>
                  <p>Select one or more active branches for this subscription.</p>
                </div>
                <span className="status-pill">{branchIds.length} selected</span>
              </div>

              <div className="branch-checks recurring-branch-checks">
                {(context.data?.branches ?? []).map(branch => (
                  <label className={'check-option' + (!branch.isActive ? ' is-disabled' : '')} key={branch.branchId}>
                    <input
                      type="checkbox"
                      checked={branchIds.includes(branch.branchId)}
                      disabled={!branch.isActive || Boolean(purchase)}
                      onChange={event => {
                        setBranchIds(current => event.target.checked
                          ? [...current, branch.branchId]
                          : current.filter(id => id !== branch.branchId));
                        setAuthorizationId(crypto.randomUUID());
                      }}
                    />
                    <span>{branch.name} ({branch.code})</span>
                    {!branch.isActive && <small>Inactive</small>}
                  </label>
                ))}
                {activeBranches.length === 0 && (
                  <div className="empty-state">There are no active branches available for recurring checkout.</div>
                )}
              </div>

              {selectedBundle && (
                <p className="notice">
                  Bundle catalogue reference: {selectedBundle.code}. The exact recurring amount and billing schedule are returned by the server-created contract.
                </p>
              )}

              <div className="recurring-purchase-actions">
                <button
                  className="primary-action"
                  disabled={!canCreate}
                  onClick={() => createPurchase.mutate()}
                >
                  {createPurchase.isPending ? 'Creating recurring contract…' : 'Continue to recurring checkout'}
                </button>
                <button className="subtle-action" onClick={() => void context.refetch()}>
                  Refresh branch readiness
                </button>
              </div>
            </>
          )}

          {purchase && (
            <div className="recurring-contract-card">
              <div className="recurring-contract-heading">
                <div>
                  <span>Server-created recurring contract</span>
                  <strong>{purchase.contract.bundleCode}</strong>
                </div>
                <span className="status-pill">{purchase.contract.status}</span>
              </div>
              <div className="management-detail-grid">
                <div><span>Recurring amount</span><strong>{currency(purchase.contract.amountMinor, purchase.contract.currencyCode)}</strong></div>
                <div><span>Billing cycles</span><strong>{purchase.contract.totalCount}</strong></div>
                <div><span>Paid cycles</span><strong>{purchase.contract.paidCount}</strong></div>
                <div><span>Branches</span><strong>{purchase.contract.branchIds.length}</strong></div>
                <div><span>Auto renewal</span><strong>{purchase.contract.autoRenew ? 'Enabled' : 'Awaiting provider lifecycle'}</strong></div>
                <div><span>Next charge</span><strong>{purchase.contract.nextChargeAtUtc ? new Date(purchase.contract.nextChargeAtUtc).toLocaleString() : 'Not scheduled yet'}</strong></div>
              </div>
              <p className="management-detail-readonly-note">
                A checkout callback only proves signature integrity. The contract status and paid-through period change only when the signed Razorpay webhook is processed.
              </p>
              {!callback && (
                <button
                  className="primary-action"
                  disabled={verifyCallback.isPending}
                  onClick={() => void launchCheckout(purchase)}
                >
                  Reopen secure Razorpay checkout
                </button>
              )}
              {callback && (
                <button
                  className="subtle-action"
                  disabled={verifyCallback.isPending}
                  onClick={() => verifyCallback.mutate(callback)}
                >
                  {verifyCallback.isPending ? 'Verifying callback…' : 'Retry callback verification'}
                </button>
              )}
            </div>
          )}
        </>
      )}

      {message && <p className="form-message" role="status">{message}</p>}
      {createPurchase.isError && <p className="error-text">{apiErrorMessage(createPurchase.error)}</p>}
      {verifyCallback.isError && <p className="error-text">{apiErrorMessage(verifyCallback.error)}</p>}
      {cancelRecurring.isError && <p className="error-text">{apiErrorMessage(cancelRecurring.error)}</p>}
    </section>
  );
}
