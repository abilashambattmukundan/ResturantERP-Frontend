import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { getApplicationBranches } from '../../../lib/identity';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { diningService } from '../../../shared/services/dining-service';
import { waiterService, type GuestServiceRequest } from '../services/waiter-api';

type DiningTable = {
  id: string;
  tableCode: string;
  name?: string | null;
  areaId?: string | null;
  isActive?: boolean;
};
type OneTimeAccess = {
  tableId: string;
  tableCode: string;
  guestToken: string;
  credentialShownOnce: true;
  rotatedAtUtc: string;
};

function guestRequestUrl(branchId: string, token: string): string {
  const base = import.meta.env.VITE_PUBLIC_ONLINE_ORDERING_URL || window.location.origin;
  const url = new URL(base);
  url.searchParams.set('guestService', '1');
  url.searchParams.set('branchId', branchId);
  // Keep the credential in the fragment so it is not sent in the HTTP request URL or referrer.
  url.hash = new URLSearchParams({ token }).toString();
  return url.toString();
}

function requestLabel(value: string): string {
  return value === 'InProgress' ? 'In progress' : value;
}

export function WaiterGuestRequestsPage() {
  const branchId = useCurrentBranchId();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('Open,InProgress');
  const [message, setMessage] = useState('');
  const [latestAccess, setLatestAccess] = useState<OneTimeAccess | null>(null);

  const branches = useQuery({
    queryKey: ['application-branches', 'waiter'],
    queryFn: () => getApplicationBranches('waiter'),
  });
  const currentBranch = branches.data?.find(branch => branch.id === branchId);
  const canManage = currentBranch?.role?.toLowerCase() === 'branchmanager';

  const queue = useQuery({
    queryKey: ['waiter', 'guest-service-requests', branchId, statusFilter],
    queryFn: () => waiterService.guestServiceRequests(branchId!, statusFilter === 'Open,InProgress' ? undefined : statusFilter),
    enabled: Boolean(branchId),
    refetchInterval: 15000,
  });
  const tables = useQuery({
    queryKey: ['waiter', 'guest-service-tables', branchId],
    queryFn: () => diningService.tables(branchId!),
    enabled: Boolean(branchId && canManage),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['waiter', 'guest-service-requests', branchId] });
    await queryClient.invalidateQueries({ queryKey: ['waiter', 'guest-service-tables', branchId] });
  };

  const claim = useMutation({
    mutationFn: (requestId: string) => waiterService.claimGuestServiceRequest(branchId!, requestId),
    onSuccess: async () => { setMessage('Request assigned to you.'); await refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const complete = useMutation({
    mutationFn: (requestId: string) => waiterService.completeGuestServiceRequest(branchId!, requestId),
    onSuccess: async () => { setMessage('Guest request completed.'); await refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const rotate = useMutation({
    mutationFn: (tableId: string) => waiterService.rotateGuestTableAccess(branchId!, tableId),
    onSuccess: (access: OneTimeAccess) => {
      setLatestAccess(access);
      setMessage('A new guest-service link was created. Copy it now; the token will not be shown again.');
      void refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const revoke = useMutation({
    mutationFn: (tableId: string) => waiterService.revokeGuestTableAccess(branchId!, tableId),
    onSuccess: () => { setLatestAccess(null); setMessage('Guest-service access revoked for this table.'); },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const requestRows = (queue.data ?? []) as GuestServiceRequest[];
  const tableRows = (tables.data ?? []) as DiningTable[];
  const activeTables = useMemo(() => tableRows.filter(table => table.isActive !== false), [tableRows]);

  async function copy(text: string, success: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(success);
    } catch {
      setMessage('Clipboard access is unavailable. Select and copy the text manually.');
    }
  }

  if (!branchId) {
    return <main className="waiter-guest-requests"><section className="feature-panel"><h2>Guest requests</h2><p>Select an authorized branch to view guest service requests.</p></section></main>;
  }

  return (
    <main className="waiter-guest-requests">
      <section className="feature-panel waiter-guest-intro">
        <div className="feature-panel-heading">
          <div><h2>Guest service requests</h2><p>Track calls for assistance, water, bills and other table-side service.</p></div>
          <span className="waiter-guest-live">Refreshes every 15 seconds</span>
        </div>
        <label className="waiter-guest-filter">Queue
          <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            <option value="Open,InProgress">Open and in progress</option>
            <option value="Open">Open</option>
            <option value="InProgress">In progress</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </label>
        {message && <p className="notice" role="status">{message}</p>}
      </section>

      <section className="waiter-guest-request-list" aria-label="Guest service request queue">
        {queue.isLoading && <div className="feature-panel"><p>Loading guest requests…</p></div>}
        {queue.isError && <div className="feature-panel"><p className="error-text">{apiErrorMessage(queue.error)}</p></div>}
        {!queue.isLoading && !queue.isError && requestRows.length === 0 &&
          <div className="feature-panel"><p>No requests are waiting in this queue.</p></div>}
        {requestRows.map(request => (
          <article className="feature-panel waiter-guest-request-card" key={request.id}>
            <div className="waiter-guest-request-heading">
              <div>
                <span className="waiter-guest-table">{request.tableCode}</span>
                <h3>{request.requestType}</h3>
                <p>{request.guestName || 'Guest'} · {new Date(request.createdAtUtc).toLocaleString()}</p>
              </div>
              <span className={'waiter-guest-status status-' + request.status.toLowerCase()}>{requestLabel(request.status)}</span>
            </div>
            {request.note && <p className="waiter-guest-note">{request.note}</p>}
            {request.status === 'Open' &&
              <button className="primary-action" disabled={claim.isPending} onClick={() => claim.mutate(request.id)}>
                {claim.isPending ? 'Claiming…' : 'Claim request'}
              </button>}
            {request.status === 'InProgress' &&
              <button className="primary-action" disabled={complete.isPending} onClick={() => complete.mutate(request.id)}>
                {complete.isPending ? 'Completing…' : 'Mark completed'}
              </button>}
            {request.status !== 'Open' && request.status !== 'InProgress' &&
              <p className="waiter-guest-closed">Closed {request.completedAtUtc ? '· ' + new Date(request.completedAtUtc).toLocaleString() : ''}</p>}
          </article>
        ))}
      </section>

      {canManage && <section className="feature-panel waiter-guest-link-admin">
        <div className="feature-panel-heading">
          <div><h2>Guest-service QR link management</h2><p>Rotate a table link to create a new secret. Previous links stop working immediately.</p></div>
        </div>
        {tables.isLoading ? <p>Loading dining tables…</p> : tables.isError ? <p className="error-text">{apiErrorMessage(tables.error)}</p> :
          <div className="waiter-guest-table-grid">
            {activeTables.map(table => (
              <article className="waiter-guest-table-card" key={table.id}>
                <div><strong>{table.tableCode}</strong><small>{table.name || 'Dining table'}</small></div>
                <div className="action-row">
                  <button className="table-action" disabled={rotate.isPending} onClick={() => {
                    if (window.confirm('Create a new guest-service link for ' + table.tableCode + '? The previous token will be invalidated.')) rotate.mutate(table.id);
                  }}>Rotate link</button>
                  <button className="table-action" disabled={revoke.isPending} onClick={() => {
                    if (window.confirm('Revoke guest-service access for ' + table.tableCode + '?')) revoke.mutate(table.id);
                  }}>Revoke</button>
                </div>
              </article>
            ))}
          </div>}
        {latestAccess && <div className="waiter-guest-secret">
          <strong>One-time guest link for {latestAccess.tableCode}</strong>
          <code>{latestAccess.guestToken}</code>
          <button className="subtle-action" onClick={() => copy(latestAccess.guestToken, 'Guest token copied.')}>Copy token</button>
          <label>Public guest-service link<input readOnly value={guestRequestUrl(branchId, latestAccess.guestToken)} /></label>
          <button className="primary-action" onClick={() => copy(guestRequestUrl(branchId, latestAccess.guestToken), 'Guest link copied. Add it to the table QR code.')}>Copy link for table QR</button>
          <small>Save this link in the table QR code. The secret is only shown once; rotate it to replace it. This interface provides the link payload, not a QR image.</small>
        </div>}
      </section>}
    </main>
  );
}
