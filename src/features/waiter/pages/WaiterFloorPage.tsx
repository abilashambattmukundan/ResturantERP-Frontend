import { useCurrentBranchId } from '../../../lib/use-branch';
import { apiErrorMessage } from '../../../lib/api';
import { useWaiterFloor, type WaiterDiningArea, type WaiterDiningTable } from '../hooks/use-waiter-floor';

export function WaiterFloorPage() {
  const branchId = useCurrentBranchId();
  const floor = useWaiterFloor(branchId);
  const areas = (floor.areas.data ?? []) as WaiterDiningArea[];
  const tables = (floor.tables.data ?? []) as WaiterDiningTable[];

  if (!branchId) return <div className="feature-page"><h1>Floor map</h1><div className="notice">Select a Waiter-enabled branch first.</div></div>;

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>DINING FLOOR</div><h1>Floor map & table directory</h1><p>Branch dining areas, active tables, seating capacity and QR identifiers from the dining API.</p></div><button className="subtle-action" onClick={() => { void floor.areas.refetch(); void floor.tables.refetch(); }}>Refresh</button></div>
    {(floor.areas.isError || floor.tables.isError) && <div className="error-state">{apiErrorMessage(floor.areas.error ?? floor.tables.error)}</div>}
    {floor.areas.isLoading || floor.tables.isLoading ? <div className="empty-state">Loading dining floor…</div> : areas.length === 0 ? <div className="empty-state">No dining areas are configured for this branch.</div> : <div className="floor-area-list">{areas.map(area => {
      const areaTables = tables.filter(table => table.diningAreaId === area.id).sort((a,b)=>a.displayOrder-b.displayOrder);
      return <section className="feature-panel" key={area.id}><div className="feature-panel-heading"><div><h2>{area.name}</h2><p>{area.floorOrSection || area.code} · {areaTables.length} tables · {area.isActive ? 'Active area' : 'Inactive area'}</p></div><span className="status-pill">{area.code}</span></div>{areaTables.length===0?<div className="empty-state">No tables in this dining area.</div>:<div className="module-grid">{areaTables.map(table=><article className="module-card" key={table.id}><div className="module-symbol symbol-cyan"><span>{table.tableCode.slice(0,3)}</span></div><div className="module-card-copy"><span className="module-group">{table.isActive?'Active table':'Inactive table'}</span><h3>{table.tableCode}</h3><p>Capacity: {table.seatingCapacity} guests</p><small>{table.qrIdentifier ? 'QR configured' : 'No QR identifier'}</small></div></article>)}</div>}</section>;
    })}</div>}
    <p className="muted">The current dining API returns table configuration, not live occupancy or waiter assignment. Occupied/free and assigned-table states are not fabricated here.</p>
  </div>;
}
