import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getApplicationBranches } from '../../../lib/identity';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { apiErrorMessage } from '../../../lib/api';
import { diningService } from '../../../shared/services/dining-service';
import { useWaiterFloor } from '../hooks/use-waiter-floor';

export function WaiterFloorPage() {
  const branchId = useCurrentBranchId();
  const floor = useWaiterFloor(branchId);
  const queryClient = useQueryClient();
  const [targets, setTargets] = useState<Record<string, string>>({});
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [mergeTarget, setMergeTarget] = useState('');
  const [actionError, setActionError] = useState('');
  const [waiterTargets, setWaiterTargets] = useState<Record<string, string>>({});
  const branchAccess = useQuery({ queryKey: ['application-branches', 'waiter'], queryFn: () => getApplicationBranches('waiter') });
  const canReassign = branchAccess.data?.some(branch => branch.id === branchId && branch.role === 'BranchManager') ?? false;
  const waiterStaff = useQuery({ queryKey: ['waiter', 'staff', branchId], queryFn: () => diningService.waiterStaff(branchId), enabled: Boolean(branchId) && canReassign });
  const key = ['waiter', 'floor', branchId];
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });
  const assign = useMutation({
    mutationFn: (tableId: string) => diningService.assignWaiterToMe(branchId, tableId),
    onSuccess: () => { setActionError(''); refresh(); },
    onError: e => setActionError(apiErrorMessage(e)),
  });
  const reassign = useMutation({
    mutationFn: ({ tableId, waiterObjectId }: { tableId: string; waiterObjectId: string }) => diningService.assignWaiter(branchId, tableId, waiterObjectId),
    onSuccess: () => { setActionError(''); refresh(); },
    onError: e => setActionError(apiErrorMessage(e)),
  });
  const release = useMutation({
    mutationFn: (tableId: string) => diningService.releaseWaiterAssignment(branchId, tableId),
    onSuccess: () => { setActionError(''); refresh(); },
    onError: e => setActionError(apiErrorMessage(e)),
  });
  const transfer = useMutation({
    mutationFn: ({ tableId, targetId }: { tableId: string; targetId: string }) => diningService.transferTableOrders(branchId, tableId, targetId),
    onSuccess: () => { setActionError(''); refresh(); },
    onError: e => setActionError(apiErrorMessage(e)),
  });
  const merge = useMutation({
    mutationFn: () => diningService.mergeTableOrders(branchId, mergeTarget, selectedSources),
    onSuccess: () => { setActionError(''); setSelectedSources([]); setMergeTarget(''); refresh(); },
    onError: e => setActionError(apiErrorMessage(e)),
  });
  const releaseMerge = useMutation({
    mutationFn: (mergeGroupId: string) => diningService.releaseTableMergeGroup(branchId, mergeGroupId),
    onSuccess: () => { setActionError(''); refresh(); },
    onError: e => setActionError(apiErrorMessage(e)),
  });
  const areas = floor.data?.areas ?? [];
  const tables = floor.data?.tables ?? [];
  const selectableSources = useMemo(() => tables.filter(t => t.isActive && !t.mergeGroupId && t.id !== mergeTarget && t.activeOrderCount > 0), [tables, mergeTarget]);
  const mergeTargets = tables.filter(t => t.isActive && !t.mergeGroupId);
  const busy = assign.isPending || reassign.isPending || release.isPending || transfer.isPending || merge.isPending || releaseMerge.isPending;

  if (!branchId) return <div className="feature-page"><h1>Floor map</h1><div className="notice">Select a Waiter-enabled branch first.</div></div>;

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>DINING FLOOR</div><h1>Live floor & table service</h1><p>Live open-order occupancy, waiter assignments and table movement for this branch.</p></div><button className="subtle-action" onClick={() => { void floor.refetch(); }}>Refresh</button></div>
    {floor.isError && <div className="error-state">{apiErrorMessage(floor.error)}</div>}
    {actionError && <div className="error-state">{actionError}</div>}
    {floor.isLoading ? <div className="empty-state">Loading dining floor…</div> : <>
      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Merge tables</h2><p>Move active orders from several source tables onto one target table.</p></div></div>
        <div className="form-grid">
          <label>Target table<select value={mergeTarget} onChange={e => setMergeTarget(e.target.value)}><option value="">Select target</option>{mergeTargets.map(t => <option key={t.id} value={t.id}>{t.tableCode}</option>)}</select></label>
          <label>Source tables<select multiple value={selectedSources} onChange={e => setSelectedSources(Array.from(e.target.selectedOptions, o => o.value))}>{selectableSources.map(t => <option key={t.id} value={t.id}>{t.tableCode} · {t.activeOrderCount} open orders</option>)}</select></label>
        </div>
        <button className="subtle-action" disabled={busy || !mergeTarget || selectedSources.length === 0} onClick={() => merge.mutate()}>{merge.isPending ? 'Merging…' : 'Merge active table orders'}</button>
      </section>
      {areas.length === 0 ? <div className="empty-state">No dining areas are configured for this branch.</div> : <div className="floor-area-list">{areas.map(area => {
        const areaTables = tables.filter(table => table.diningAreaId === area.id).sort((a,b)=>a.displayOrder-b.displayOrder);
        return <section className="feature-panel" key={area.id}>
          <div className="feature-panel-heading"><div><h2>{area.name}</h2><p>{area.floorOrSection || area.code} · {areaTables.length} tables · {area.isActive ? 'Active area' : 'Inactive area'}</p></div><span className="status-pill">{area.code}</span></div>
          {areaTables.length===0?<div className="empty-state">No tables in this dining area.</div>:<div className="module-grid">{areaTables.map(table=><article className="module-card" key={table.id}>
            <div className="module-symbol symbol-cyan"><span>{table.tableCode.slice(0,3)}</span></div>
            <div className="module-card-copy">
              <span className="module-group">{!table.isActive?'Inactive table':table.isMergedGroupTarget?'Merged target':table.isMergedGroupSource?'Merged source':table.isOccupied?'Occupied':'Available'}</span>
              <h3>{table.tableCode}</h3>
              <p>Capacity: {table.seatingCapacity} guests · {table.activeOrderCount} open orders</p>
              <small>{table.qrIdentifier ? 'QR configured' : 'No QR identifier'}</small>
              <small>{table.assignedWaiterObjectId ? 'Assigned waiter: '+(table.assignedWaiterDisplayName || 'Name unavailable') : 'No waiter assigned'}</small>
              {table.mergeGroupId && <small>Physical layout: {table.mergeGroupLabel} · {table.mergedTableCodes?.join(' + ')}</small>}
              <div className="action-row">
                {!table.isMergedGroupSource && (table.assignedWaiterObjectId ? <button className="subtle-action" disabled={busy} onClick={() => release.mutate(table.id)}>Release assignment</button> : <button className="subtle-action" disabled={busy || !table.isActive} onClick={() => assign.mutate(table.id)}>Assign to me</button>)}
                {canReassign && table.isMergedGroupTarget && table.mergeGroupId && <button className="subtle-action" disabled={busy} onClick={() => releaseMerge.mutate(table.mergeGroupId!)}>Release physical merge</button>}
              </div>
              {canReassign && table.isActive && !table.isMergedGroupSource && <div className="form-grid">
                <label>Assign to Waiter<select value={waiterTargets[table.id] ?? ''} onChange={e => setWaiterTargets(old => ({ ...old, [table.id]: e.target.value }))}>
                  <option value="">Select active Waiter</option>
                  {(waiterStaff.data ?? []).map(staff => <option key={staff.objectId} value={staff.objectId} disabled={!staff.displayName}>{staff.displayName ? `${staff.displayName} · ${staff.assignedTableCount} assigned` : `Name unavailable · ${staff.assignedTableCount} assigned`}</option>)}
                </select></label>
                <button className="subtle-action" disabled={busy || !waiterTargets[table.id]} onClick={() => reassign.mutate({ tableId: table.id, waiterObjectId: waiterTargets[table.id] })}>Assign / reassign</button>
              </div>}
              {table.activeOrderCount > 0 && !table.mergeGroupId && <div className="form-grid">
                <label>Transfer orders to<select value={targets[table.id] ?? ''} onChange={e => setTargets(old => ({...old,[table.id]:e.target.value}))}><option value="">Choose target table</option>{tables.filter(t => t.isActive && !t.mergeGroupId && t.id !== table.id).map(t => <option key={t.id} value={t.id}>{t.tableCode}</option>)}</select></label>
                <button className="subtle-action" disabled={busy || !targets[table.id]} onClick={() => transfer.mutate({tableId:table.id,targetId:targets[table.id]})}>Transfer open orders</button>
              </div>}
            </div>
          </article>)}</div>}
        </section>;
      })}</div>}
    </>}
  </div>;
}
