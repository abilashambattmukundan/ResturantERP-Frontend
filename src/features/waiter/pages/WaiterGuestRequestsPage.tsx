import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getApplicationBranches, getIdentityMe } from '../../../lib/identity';
import { apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { diningService } from '../../../shared/services/dining-service';
import {
  waiterService,
  type WaiterGuestServiceAccess,
  type WaiterGuestServiceRequest,
  type WaiterGuestServiceRequestStatus,
} from '../services/waiter-api';

type GuestServiceTable = { id: string; tableCode: string; isActive: boolean };

const requestLabels: Record<string, string> = {
  Assistance: 'Assistance',
  Water: 'Water',
  Bill: 'Bill',
  Cleaning: 'Cleaning',
  Other: 'Other',
};

function buildGuestRequestUrl(token: string): string | null {
  const configuredUrl = import.meta.env.VITE_PUBLIC_GUEST_SERVICE_URL?.trim();
  if (!configuredUrl) return null;
  try {
    const url = new URL(configuredUrl);
    url.search = '';
    url.hash = 'token=' + encodeURIComponent(token);
    return url.toString();
  } catch {
    return null;
  }
}

export function WaiterGuestRequestsPage() {
  const branchId = useCurrentBranchId();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<'active' | WaiterGuestServiceRequestStatus>('active');
  const [selectedTableId, setSelectedTableId] = useState('');
  const [issuedAccess, setIssuedAccess] = useState<WaiterGuestServiceAccess | null>(null);
  const [feedback, setFeedback] = useState('');

  const branchAccess = useQuery({
    queryKey: ['application-branches', 'waiter'],
    queryFn: () => getApplicationBranches('waiter'),
    enabled: Boolean(branchId),
  });
  const isBranchManager = branchAccess.data?.some(
    branch => branch.id === branchId && branch.role === 'BranchManager',
  ) ?? false;

  const identity = useQuery({
    queryKey: ['identity', 'me'],
    queryFn: getIdentityMe,
    enabled: Boolean(branchId),
    staleTime: 60000,
  });

  const requests = useQuery({
    queryKey: ['waiter', 'guest-service-requests', branchId, status],
    queryFn: () => waiterService.guestServiceRequests(
      branchId,
      status === 'active' ? undefined : status,
    ),
    enabled: Boolean(branchId),
    refetchInterval: 15000,
  });

  const tables = useQuery({
    queryKey: ['waiter', 'guest-service-access-tables', branchId],
    queryFn: async () => await diningService.tables(branchId) as GuestServiceTable[],
    enabled: Boolean(branchId && isBranchManager),
  });

  const refreshRequests = () =>
    queryClient.invalidateQueries({ queryKey: ['waiter', 'guest-service-requests', branchId] });

  const claim = useMutation({
    mutationFn: (requestId: string) => waiterService.claimGuestServiceRequest(branchId, requestId),
    onSuccess: async () => {
      setFeedback('Request claimed. It is now assigned to your staff identity.');
      await refreshRequests();
    },
    onError: error => setFeedback(apiErrorMessage(error)),
  });

  const complete = useMutation({
    mutationFn: (requestId: string) => waiterService.completeGuestServiceRequest(branchId, requestId),
    onSuccess: async () => {
      setFeedback('Request completed.');
      await refreshRequests();
    },
    onError: error => setFeedback(apiErrorMessage(error)),
  });

  const rotate = useMutation({
    mutationFn: (tableId: string) => waiterService.rotateGuestServiceAccess(branchId, tableId),
    onSuccess: access => {
      setIssuedAccess(access);
      setFeedback('A new guest token was issued. The previous token for this table is no longer valid.');
    },
    onError: error => setFeedback(apiErrorMessage(error)),
  });

  const revoke = useMutation({
    mutationFn: (tableId: string) => waiterService.revokeGuestServiceAccess(branchId, tableId),
    onSuccess: () => {
      setIssuedAccess(null);
      setFeedback('Guest access for this table has been revoked.');
    },
    onError: error => setFeedback(apiErrorMessage(error)),
  });

  const cancel = useMutation({
    mutationFn: (requestId: string) => waiterService.cancelGuestServiceRequest(branchId, requestId),
    onSuccess: async () => {
      setFeedback('Request cancelled.');
      await refreshRequests();
    },
    onError: error => setFeedback(apiErrorMessage(error)),
  });

  const rows = requests.data ?? [];
  const tableOptions = (tables.data ?? []).filter(table => table.isActive);
  const publicGuestUrl = issuedAccess ? buildGuestRequestUrl(issuedAccess.guestToken) : null;
  const busy = claim.isPending || complete.isPending || cancel.isPending || rotate.isPending || revoke.isPending;

  const copyValue = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback(label + ' copied to clipboard.');
    } catch {
      setFeedback('Clipboard access was unavailable. Select and copy the displayed value.');
    }
  };

  if (!branchId) {
    return <div className="feature-page"><h1>Guest requests</h1><div className="notice">Select a Waiter-authorized branch to see table service requests.</div></div>;
  }

  return (
    <div className="feature-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />TABLE SERVICE</div>
          <h1>Guest requests</h1>
          <p>Table QR requests are routed to the Waiter queue for this branch.</p>
        </div>
        <span className="status-pill">Refreshes every 15 seconds</span>
      </div>

      {feedback && <p className="muted" role="status">{feedback}</p>}

      {isBranchManager && (
        <section className="feature-panel">
          <div className="feature-panel-heading">
            <div>
              <h2>Table guest access</h2>
              <p>Issue a one-time table token for the public guest request page, or revoke access.</p>
            </div>
          </div>
          {tables.isError && <div className="error-state">{apiErrorMessage(tables.error)}</div>}
          <div className="form-grid">
            <label>
              Active table
              <select value={selectedTableId} onChange={event => setSelectedTableId(event.target.value)}>
                <option value="">Select table</option>
                {tableOptions.map(table => (
                  <option key={table.id} value={table.id}>{table.tableCode}</option>
                ))}
              </select>
            </label>
            <div className="action-row">
              <button className="subtle-action" disabled={busy || !selectedTableId} onClick={() => rotate.mutate(selectedTableId)}>
                {rotate.isPending ? 'Issuing…' : 'Issue / rotate token'}
              </button>
              <button className="subtle-action" disabled={busy || !selectedTableId} onClick={() => revoke.mutate(selectedTableId)}>
                Revoke token
              </button>
            </div>
          </div>
          {issuedAccess && (
            <div className="notice">
              <p><strong>One-time credential for table {issuedAccess.tableCode}</strong></p>
              <p>This token is shown only in this response. Save it in the table QR link now; it is not stored in browser storage.</p>
              <label>Guest token</label>
              <p><code>{issuedAccess.guestToken}</code></p>
              <button className="table-action" onClick={() => void copyValue(issuedAccess.guestToken, 'Guest token')}>Copy token</button>
              {publicGuestUrl ? (
                <>
                  <label>Guest request URL</label>
                  <p><a href={publicGuestUrl} target="_blank" rel="noreferrer">{publicGuestUrl}</a></p>
                  <button className="table-action" onClick={() => void copyValue(publicGuestUrl, 'Guest request URL')}>Copy guest URL</button>
                </>
              ) : (
                <p className="muted">Set VITE_PUBLIC_GUEST_SERVICE_URL to the deployed Online Ordering guest-request URL to generate a ready-to-print QR link.</p>
              )}
            </div>
          )}
        </section>
      )}

      <section className="feature-panel">
        <div className="form-grid">
          <label>
            Request status
            <select value={status} onChange={event => setStatus(event.target.value as typeof status)}>
              <option value="active">Open and in progress</option>
              <option value="Open">Open</option>
              <option value="InProgress">In progress</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>
          <div className="action-row">
            <button className="subtle-action" disabled={requests.isFetching} onClick={() => void requests.refetch()}>Refresh queue</button>
            <span className="muted">{rows.length} request(s)</span>
          </div>
        </div>

        {requests.isLoading ? <div className="empty-state">Loading guest requests…</div>
          : requests.isError ? <div className="error-state">{apiErrorMessage(requests.error)}</div>
            : rows.length === 0 ? <div className="empty-state">No guest requests in this view.</div>
              : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Created</th><th>Table</th><th>Request</th><th>Guest</th><th>Details</th><th>Status</th><th>Actions</th></tr></thead>
                    <tbody>
                      {rows.map((request: WaiterGuestServiceRequest) => (
                        <tr key={request.id}>
                          <td>{new Date(request.createdAtUtc).toLocaleTimeString()}</td>
                          <td><strong>{request.tableCode}</strong></td>
                          <td>{requestLabels[request.requestType] ?? request.requestType}</td>
                          <td>{request.guestName || 'Guest'}</td>
                          <td>{request.note || '—'}</td>
                          <td>{request.status === 'InProgress' ? 'In progress' : request.status}</td>
                          <td>
                            <div className="action-row">
                              {request.status === 'Open' && (
                                <button className="table-action" disabled={busy} onClick={() => claim.mutate(request.id)}>Claim</button>
                              )}
                              {request.status === 'InProgress' && (
                                <button className="table-action" disabled={busy} onClick={() => complete.mutate(request.id)}>Complete</button>
                              )}
                              {(request.status === 'Open' || request.status === 'InProgress') &&
                                (isBranchManager || request.claimedByUserId === identity.data?.userId) && (
                                  <button className="table-action" disabled={busy} onClick={() => cancel.mutate(request.id)}>Cancel</button>
                                )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
      </section>
    </div>
  );
}
