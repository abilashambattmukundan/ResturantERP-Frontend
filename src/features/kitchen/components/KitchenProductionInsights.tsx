import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ChefHat, Clock3, Flame, RefreshCw, Scale } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { kitchenService } from '../services/kitchen-api';

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return value.toFixed(2) + ' ' + currency;
  }
}

export function KitchenProductionInsights({ branchId }: { branchId: string }) {
  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const dispatch = useQuery({
    queryKey: ['kitchen', 'dispatch-board', branchId],
    queryFn: () => kitchenService.dispatchBoard(branchId),
    enabled: Boolean(branchId),
    refetchInterval: 15000,
  });
  const recipes = useQuery({
    queryKey: ['kitchen', 'recipes', branchId],
    queryFn: () => kitchenService.recipes(branchId),
    enabled: Boolean(branchId),
  });
  const recipeId = selectedRecipeId || recipes.data?.[0]?.productId || '';
  const cost = useQuery({
    queryKey: ['kitchen', 'recipe-cost', branchId, recipeId],
    queryFn: () => kitchenService.recipeCost(branchId, recipeId),
    enabled: Boolean(branchId && recipeId),
  });
  const queued = useMemo(
    () => (dispatch.data?.stations ?? []).reduce((sum, station) => sum + station.queuedCount, 0) +
      (dispatch.data?.unassignedTickets.length ?? 0),
    [dispatch.data],
  );

  return (
    <section className="kitchen-insights">
      <div className="feature-panel-heading">
        <div><h2>Production dispatch</h2><p>Station workload and transparent queue-age prioritisation. Refreshes every 15 seconds.</p></div>
        <button className="table-action" onClick={() => void dispatch.refetch()} disabled={dispatch.isFetching}>
          <RefreshCw size={14} /> {dispatch.isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {dispatch.isError && <p className="error-text">{apiErrorMessage(dispatch.error)}</p>}
      <div className="kitchen-dispatch-summary">
        <div><span>QUEUED</span><b>{queued}</b></div>
        <div><span>PREPARING</span><b>{dispatch.data?.totalPreparing ?? '—'}</b></div>
        <div><span>READY</span><b>{dispatch.data?.totalReady ?? '—'}</b></div>
      </div>
      {dispatch.isLoading ? <p>Loading station workload…</p> :
        <div className="kitchen-dispatch-grid">
          {(dispatch.data?.stations ?? []).map(station => (
            <article className="kitchen-dispatch-card" key={station.stationId}>
              <div className="kitchen-dispatch-title"><div><span>{station.stationCode}</span><h3>{station.stationName}</h3></div><ChefHat size={19}/></div>
              <div className="kitchen-dispatch-counts"><span>{station.queuedCount} queued</span><span>{station.preparingCount} preparing</span><span>{station.readyCount} ready</span></div>
              {station.queue.length === 0 ? <p className="muted-copy">No queued tickets.</p> :
                <ol>{station.queue.slice(0, 5).map(ticket => (
                  <li key={ticket.ticketId}>
                    <div><b>#{ticket.orderNumber} · {ticket.productName}</b><small>× {ticket.quantity} · {ticket.queueAgeMinutes} min waiting</small></div>
                    <span className={ticket.isOverdue ? 'dispatch-overdue' : 'dispatch-priority'}>
                      {ticket.isOverdue ? <AlertTriangle size={13}/> : <Clock3 size={13}/>}
                      {ticket.isOverdue ? 'Overdue' : 'Priority ' + ticket.priorityScore.toFixed(2)}
                    </span>
                  </li>
                ))}</ol>}
            </article>
          ))}
          {(dispatch.data?.unassignedTickets.length ?? 0) > 0 && <article className="kitchen-dispatch-card dispatch-unassigned">
            <div className="kitchen-dispatch-title"><div><span>ROUTING GAP</span><h3>Unassigned tickets</h3></div><AlertTriangle size={19}/></div>
            <p>These tickets need a product-to-station route.</p>
            <ol>{dispatch.data?.unassignedTickets.map(ticket => <li key={ticket.ticketId}><div><b>#{ticket.orderNumber} · {ticket.productName}</b><small>{ticket.queueAgeMinutes} min waiting</small></div><span className="dispatch-overdue">Unassigned</span></li>)}</ol>
          </article>}
          {(dispatch.data?.stations.length ?? 0) === 0 && <p className="muted-copy">No active stations configured for this branch.</p>}
        </div>}
      <div className="kitchen-recipe-costing">
        <div className="feature-panel-heading"><div><h2>Recipe cost estimate</h2><p>Calculated from branch ingredient batch costs. Source currencies remain separate.</p></div><Scale size={19}/></div>
        <label>Prepared product<select value={recipeId} onChange={event => setSelectedRecipeId(event.target.value)}>
          <option value="">Select a recipe</option>
          {(recipes.data ?? []).map(recipe => <option key={recipe.productId} value={recipe.productId}>{recipe.name} · {recipe.sku}</option>)}
        </select></label>
        {recipes.isLoading ? <p>Loading recipes…</p> : recipes.isError ? <p className="error-text">{apiErrorMessage(recipes.error)}</p> :
          (recipes.data?.length ?? 0) === 0 ? <p className="muted-copy">No active prepared products have recipe ingredients configured.</p> :
          cost.isLoading ? <p>Calculating ingredient costs…</p> : cost.isError ? <p className="error-text">{apiErrorMessage(cost.error)}</p> : cost.data && <>
            {!cost.data.isFullyCosted && <p className="dispatch-cost-warning"><AlertTriangle size={14}/> Some ingredients have no eligible batch cost evidence. This estimate is incomplete.</p>}
            <div className="table-wrap"><table className="data-table"><thead><tr><th>Ingredient</th><th>Recipe quantity</th><th>Base quantity</th><th>Cost evidence</th></tr></thead><tbody>
              {cost.data.ingredients.map(line => <tr key={line.productId}><td><b>{line.name}</b><small>{line.sku}</small></td><td>{line.recipeQuantity} {line.recipeUnit}</td><td>{line.requiredBaseQuantity} {line.stockUnit}</td><td>{line.costsByCurrency.length ? line.costsByCurrency.map(item => <span className="recipe-cost-value" key={item.currencyCode}>{money(item.totalCost,item.currencyCode)}</span>) : <span className="dispatch-overdue">No cost data</span>}</td></tr>)}
            </tbody></table></div>
            <div className="kitchen-cost-totals"><span>Estimated recipe cost</span>{cost.data.totalsByCurrency.length ? cost.data.totalsByCurrency.map(total => <b key={total.currencyCode}>{money(total.totalCost,total.currencyCode)}</b>) : <b>Not available</b>}</div>
            <small className="muted-copy">Calculated {new Date(cost.data.calculatedAtUtc).toLocaleString()}. Estimate only; not a posted accounting valuation.</small>
          </>}
      </div>
    </section>
  );
}
