import { useQuery } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { CashierSessionPanel } from '../components/CashierSessionPanel';
import { posOrderService } from '../services/pos-api';

export function PosCashSessionsPage() {
  const branchId = useCurrentBranchId();
  const registers = useQuery({
    queryKey: ['pos', 'cash-session-registers', branchId],
    queryFn: () => posOrderService.listRegisters(branchId!),
    enabled: Boolean(branchId),
    refetchInterval: 15000,
  });

  if (!branchId) {
    return <div className="feature-page"><h1>Cashier sessions</h1><div className="notice">Select a POS-enabled branch to view its cashier sessions.</div></div>;
  }

  return (
    <div className="feature-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />CASH CONTROL</div>
          <h1>Cashier sessions</h1>
          <p>Open, reconcile and close the cash session attached to each physical register.</p>
        </div>
        <button className="subtle-action" type="button" onClick={() => void registers.refetch()}>Refresh registers</button>
      </div>
      {registers.isLoading && <div className="empty-state">Loading branch registers…</div>}
      {registers.isError && <div className="error-state">{apiErrorMessage(registers.error)}</div>}
      {!registers.isLoading && !registers.isError && (registers.data ?? []).length === 0 && (
        <div className="empty-state">No registers have been configured for this branch. Create one in the Register workspace.</div>
      )}
      {(registers.data ?? []).map(register => (
        <section className="feature-panel" key={register.id}>
          <div className="feature-panel-heading">
            <div>
              <h2>{register.name}</h2>
              <p>{register.code} · {register.isActive ? 'Active register' : 'Inactive register'}</p>
            </div>
            <span className="status-pill">{register.hasOpenSession ? 'Session open' : 'Session closed'}</span>
          </div>
          {register.isActive
            ? <CashierSessionPanel registerId={register.id} />
            : <p className="notice">This register is inactive. Its session is not available for new cash movements.</p>}
        </section>
      ))}
    </div>
  );
}
