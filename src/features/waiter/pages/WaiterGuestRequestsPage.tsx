import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { apiErrorMessage } from '../../../lib/api';
import { waiterService, type WaiterGuestRequest, type WaiterGuestRequestAuditEvent } from '../services/waiter-api';

const labels: Record<string,string> = {
  assistance: 'Assistance', water: 'Water', bill: 'Bill', cutlery: 'Cutlery', other: 'Other',
};

export function WaiterGuestRequestsPage() {
  const branchId = useCurrentBranchId();
  const client = useQueryClient();
  const [status, setStatus] = useState('open');
  const [selectedId, setSelectedId] = useState('');
  const [message, setMessage] = useState('');
  const requests = useQuery({
    queryKey: ['waiter', 'guest-requests', branchId, status],
    queryFn: () => waiterService.guestRequests(branchId, status ? status as WaiterGuestRequest['status'] : undefined),
    enabled: Boolean(branchId),
    refetchInterval: 15000,
  });
  const audit = useQuery({
    queryKey: ['waiter', 'guest-request-audit', branchId, selectedId],
    queryFn: () => waiterService.guestRequestAudit(branchId, selectedId),
    enabled: Boolean(branchId && selectedId),
  });
  const refresh = async () => {
    await client.invalidateQueries({ queryKey: ['waiter', 'guest-requests', branchId] });
    await client.invalidateQueries({ queryKey: ['waiter', 'guest-request-audit', branchId, selectedId] });
  };
  const acknowledge = useMutation({
    mutationFn: (id: string) => waiterService.acknowledgeGuestRequest(branchId, id),
    onSuccess: async () => { setMessage('Guest request acknowledged.'); await refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const complete = useMutation({
    mutationFn: (id: string) => waiterService.completeGuestRequest(branchId, id),
    onSuccess: async () => { setMessage('Guest request marked complete.'); await refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => waiterService.cancelGuestRequest(branchId, id),
    onSuccess: async () => { setMessage('Guest request cancelled.'); await refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const rows = (requests.data ?? []) as WaiterGuestRequest[];
  const events = (audit.data ?? []) as WaiterGuestRequestAuditEvent[];
  const busy = acknowledge.isPending || complete.isPending || cancel.isPending;
  if (!branchId) return <div className="feature-page"><h1>Guest requests</h1><div className="notice">Select a Waiter-authorized branch to see table service requests.</div></div>;

  return <div className="feature-page">
    <div className="page-heading">
      <div><div className="eyebrow"><span className="eyebrow-line"/>TABLE SERVICE</div><h1>Guest requests</h1><p>Requests submitted from table QR codes are routed to this Waiter queue.</p></div>
      <span className="status-pill">Refreshes every 15 seconds</span>
    </div>
    {message && <p className={message.includes('could') || message.includes('denied') ? 'error-text' : 'success-text'} role="status">{message}</p>}
    <section className="feature-panel">
      <div className="form-grid">
        <label>Request status<select value={status} onChange={event=>{setStatus(event.target.value);setSelectedId('');}}><option value="open">Open</option><option value="acknowledged">Acknowledged</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="">All requests</option></select></label>
        <div className="action-row"><button className="subtle-action" disabled={requests.isFetching} onClick={()=>requests.refetch()}>Refresh queue</button><span className="muted">{rows.length} request(s)</span></div>
      </div>
      {requests.isLoading ? <div className="empty-state">Loading guest requests…</div>
        : requests.isError ? <div className="error-state">{apiErrorMessage(requests.error)}</div>
        : rows.length===0 ? <div className="empty-state">No guest requests in this view.</div>
        : <div className="table-wrap"><table className="data-table"><thead><tr><th>Created</th><th>Table</th><th>Request</th><th>Guest</th><th>Details</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {rows.map(row=><tr key={row.id}>
            <td>{new Date(row.createdAtUtc).toLocaleTimeString()}</td><td><b>{row.tableCode}</b></td><td>{labels[row.requestType.toLowerCase()] ?? row.requestType}</td><td>{row.guestName || 'Guest'}</td><td>{row.message || '—'}</td><td>{row.status}</td>
            <td><div className="action-row"><button className="table-action" onClick={()=>setSelectedId(row.id)}>Audit</button>
              {row.status==='open' && <button className="table-action" disabled={busy} onClick={()=>acknowledge.mutate(row.id)}>Acknowledge</button>}
              {(row.status==='open'||row.status==='acknowledged') && <button className="table-action" disabled={busy} onClick={()=>complete.mutate(row.id)}>Complete</button>}
              {(row.status==='open'||row.status==='acknowledged') && <button className="table-action" disabled={busy} onClick={()=>cancel.mutate(row.id)}>Cancel</button>}
            </div></td>
          </tr>)}
        </tbody></table></div>}
    </section>
    {selectedId && <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Request audit history</h2><p>{selectedId}</p></div><button className="subtle-action" onClick={()=>setSelectedId('')}>Close</button></div>
      {audit.isLoading ? <p>Loading audit events…</p> : audit.isError ? <p className="error-text">{apiErrorMessage(audit.error)}</p> : events.length===0 ? <p className="empty-state">No audit events.</p> :
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Detail</th></tr></thead><tbody>
          {events.map(event=><tr key={event.id}><td>{new Date(event.occurredAtUtc).toLocaleString()}</td><td>{event.actorType}{event.actorUserId ? ' · '+event.actorUserId.slice(0,8) : ''}</td><td>{event.action}</td><td>{event.detail || '—'}</td></tr>)}
        </tbody></table></div>}
    </section>}
  </div>;
}
