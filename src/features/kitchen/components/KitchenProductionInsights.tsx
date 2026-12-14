import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ChefHat, Clock3, RefreshCw, Scale } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { kitchenService } from '../services/kitchen-api';
import { KitchenDispatchTicketActions } from './KitchenDispatchTicketActions';
import { KitchenRecipeVersionControls } from './KitchenRecipeVersionControls';

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return value.toFixed(2) + ' ' + currency;
  }
}

export function KitchenProductionInsights({ branchId }: { branchId: string }) {
  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [yieldQuantity, setYieldQuantity] = useState('1');
  const [versionMessage, setVersionMessage] = useState('');
  const queryClient = useQueryClient();
  const dispatch = useQuery({
    queryKey: ['kitchen', 'dispatch-board', branchId],
    queryFn: () => kitchenService.dispatchBoard(branchId),
    enabled: Boolean(branchId),
    refetchInterval: 15000,
  });
  const stationConfig = useQuery({
    queryKey: ['kitchen', 'stations', branchId],
    queryFn: () => kitchenService.stations(branchId),
    enabled: Boolean(branchId),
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
  const versions = useQuery({
    queryKey: ['kitchen', 'recipe-versions', branchId, recipeId],
    queryFn: () => kitchenService.recipeVersions(branchId, recipeId),
    enabled: Boolean(branchId && recipeId),
  });
  const createVersion = useMutation({
    mutationFn: () => kitchenService.createRecipeVersion(branchId, recipeId, {
      yieldQuantity: Number(yieldQuantity), notes: null,
    }),
    onSuccess: () => {
      setVersionMessage('Draft recipe version created from the current catalog recipe.');
      void queryClient.invalidateQueries({ queryKey: ['kitchen', 'recipe-versions', branchId, recipeId] });
    },
    onError: error => setVersionMessage(apiErrorMessage(error)),
  });
  const activateVersion = useMutation({
    mutationFn: (versionId: string) => kitchenService.activateRecipeVersion(branchId, recipeId, versionId),
    onSuccess: () => {
      setVersionMessage('Recipe version activated. New cost estimates now use this immutable snapshot.');
      void queryClient.invalidateQueries({ queryKey: ['kitchen', 'recipe-versions', branchId, recipeId] });
      void queryClient.invalidateQueries({ queryKey: ['kitchen', 'recipe-cost', branchId, recipeId] });
    },
    onError: error => setVersionMessage(apiErrorMessage(error)),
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
              <div className="kitchen-capacity-meter"><span>{station.preparingCount} / {station.maxConcurrentTickets} active slots</span><div><i style={{ width: Math.min(100, station.capacityUtilizationPercent) + '%' }} /></div><small>{station.availableSlots} available · {station.capacityUtilizationPercent}% utilised</small></div>
              {station.queue.length === 0 ? <p className="muted-copy">No queued tickets.</p> :
                <ol>{station.queue.slice(0, 5).map(ticket => (
                  <li key={ticket.ticketId}>
                    <div><b>#{ticket.orderNumber} · {ticket.productName}</b><small>× {ticket.quantity} · {ticket.queueAgeMinutes} min waiting</small></div>
                    <span className={ticket.isOverdue ? 'dispatch-overdue' : 'dispatch-priority'}>
                      {ticket.isOverdue ? <AlertTriangle size={13}/> : <Clock3 size={13}/>}
                      {ticket.isOverdue ? 'Overdue' : 'Priority ' + ticket.priorityScore.toFixed(2)}
                    </span>
                    <KitchenDispatchTicketActions branchId={branchId} ticket={ticket} stationId={station.stationId} stations={stationConfig.data ?? []} />
                  </li>
                ))}</ol>}
            </article>
          ))}
          {(dispatch.data?.unassignedTickets.length ?? 0) > 0 && <article className="kitchen-dispatch-card dispatch-unassigned">
            <div className="kitchen-dispatch-title"><div><span>ROUTING GAP</span><h3>Unassigned tickets</h3></div><AlertTriangle size={19}/></div>
            <p>These tickets need a product-to-station route.</p>
            <ol>{dispatch.data?.unassignedTickets.map(ticket => <li key={ticket.ticketId}><div><b>#{ticket.orderNumber} · {ticket.productName}</b><small>{ticket.queueAgeMinutes} min waiting</small></div><span className="dispatch-overdue">Unassigned</span><KitchenDispatchTicketActions branchId={branchId} ticket={ticket} stationId={null} stations={stationConfig.data ?? []} /></li>)}</ol>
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
            <p className="muted-copy">{cost.data.activeVersionNumber ? 'Active recipe version ' + cost.data.activeVersionNumber + ' · yield ' + cost.data.yieldQuantity + ' ' + (cost.data.yieldUnitCode ?? '') : 'No immutable version is active; cost uses the current catalog recipe components.'}</p>
            <small className="muted-copy">Calculated {new Date(cost.data.calculatedAtUtc).toLocaleString()}. Estimate only; not a posted accounting valuation.</small>
          </>}
        <div className="kitchen-recipe-version-panel">
          <div><h3>Recipe version history</h3><p>Drafts snapshot the current catalog ingredients. Activating a version freezes its ingredient names, units, quantities and yield.</p></div>
          <div className="kitchen-version-create">
            <label>Yield quantity<input type="number" min="0.000001" step="0.001" value={yieldQuantity} onChange={event => setYieldQuantity(event.target.value)} /></label>
            <button className="subtle-action" disabled={!recipeId || createVersion.isPending || !Number.isFinite(Number(yieldQuantity)) || Number(yieldQuantity) <= 0} onClick={() => createVersion.mutate()}>
              {createVersion.isPending ? 'Creating…' : 'Create draft version'}
            </button>
          </div>
          {versionMessage && <p className="muted-copy" role="status">{versionMessage}</p>}
          {versions.isLoading ? <p>Loading recipe versions…</p> : versions.isError ? <p className="error-text">{apiErrorMessage(versions.error)}</p> :
            (versions.data?.length ?? 0) === 0 ? <p className="muted-copy">No version history yet. Create a draft to snapshot this recipe.</p> :
            <div className="kitchen-version-list">{versions.data?.map(version => <article key={version.id}>
              <div><b>Version {version.versionNumber}</b><span className={'recipe-version-status status-' + version.status}>{version.status}</span></div>
              <small>Yield {version.yieldQuantity} · {version.ingredients.length} ingredients · Created {new Date(version.createdAtUtc).toLocaleDateString()}</small>
              <ul>{version.ingredients.map(ingredient => <li key={ingredient.id}>{ingredient.name} — {ingredient.quantity} {ingredient.unitCode}{ingredient.wastePercentage ? ' + ' + ingredient.wastePercentage + '% waste' : ''}</li>)}</ul>
              <KitchenRecipeVersionControls branchId={branchId} productId={recipeId} version={version} />
            </article>)}</div>}
        </div>
      </div>
    </section>
  );
}
