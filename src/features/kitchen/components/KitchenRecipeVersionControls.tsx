import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { kitchenService, type KitchenRecipeVersion, type KitchenRecipeDraftIngredient } from '../services/kitchen-api';

function localDateTimeInput() {
  const value = new Date();
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset());
  return value.toISOString().slice(0, 16);
}

export function KitchenRecipeVersionControls({ branchId, productId, version }: {
  branchId: string; productId: string; version: KitchenRecipeVersion;
}) {
  const queryClient = useQueryClient();
  const [lines, setLines] = useState<KitchenRecipeDraftIngredient[]>([]);
  const [yieldQuantity, setYieldQuantity] = useState(String(version.yieldQuantity));
  const [notes, setNotes] = useState(version.notes ?? '');
  const [effectiveFrom, setEffectiveFrom] = useState(localDateTimeInput);
  const [effectiveTo, setEffectiveTo] = useState('');
  const [actualYield, setActualYield] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const ingredients = useQuery({ queryKey: ['kitchen', 'ingredients', branchId], queryFn: () => kitchenService.ingredients(branchId) });
  useEffect(() => {
    setLines(version.ingredients.map(line => ({ productId: line.productId, variantId: line.variantId ?? null, unitId: line.unitId, quantity: line.quantity, wastePercentage: line.wastePercentage })));
    setYieldQuantity(String(version.yieldQuantity));
    setNotes(version.notes ?? '');
  }, [version.id, version.ingredients, version.yieldQuantity, version.notes]);
  const governance = useQuery({ queryKey: ['kitchen', 'recipe-governance', branchId, productId, version.id], queryFn: () => kitchenService.recipeGovernance(branchId, productId, version.id) });
  const submitted = governance.data?.approvalStatus !== 'notSubmitted' && governance.data?.approvalStatus !== undefined;
  const approved = governance.data?.approvalStatus === 'approved';
  const effectiveRangeValid = !effectiveTo || new Date(effectiveTo).getTime() > new Date(effectiveFrom).getTime();
  const draftLocked = governance.isLoading || governance.isError || submitted;
  const now = Date.now();
  const effectiveNow = approved && Boolean(governance.data?.effectiveFromUtc) &&
    new Date(governance.data!.effectiveFromUtc!).getTime() <= now &&
    (!governance.data?.effectiveToUtc || new Date(governance.data.effectiveToUtc).getTime() >= now);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['kitchen', 'recipe-versions', branchId, productId] });
    void queryClient.invalidateQueries({ queryKey: ['kitchen', 'recipe-cost', branchId, productId] });
    void queryClient.invalidateQueries({ queryKey: ['kitchen', 'recipe-governance', branchId, productId, version.id] });
  };
  const save = useMutation({
    mutationFn: () => kitchenService.updateRecipeDraft(branchId, productId, version.id, {
      yieldQuantity: Number(yieldQuantity), yieldUnitId: version.yieldUnitId, notes,
      ingredients: lines,
    }),
    onSuccess: () => { setMessage('Draft ingredients and substitutions saved.'); refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const submit = useMutation({
    mutationFn: () => kitchenService.submitRecipeVersion(branchId, productId, version.id),
    onSuccess: () => { setMessage('Submitted for Branch Manager approval.'); refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const approve = useMutation({
    mutationFn: () => kitchenService.approveRecipeVersion(branchId, productId, version.id, {
      effectiveFromUtc: new Date(effectiveFrom).toISOString(), effectiveToUtc: effectiveTo ? new Date(effectiveTo).toISOString() : null, comment: 'Kitchen recipe review approved.',
    }),
    onSuccess: () => { setMessage('Recipe approved and effective date recorded.'); refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const activate = useMutation({
    mutationFn: () => kitchenService.activateRecipeVersion(branchId, productId, version.id),
    onSuccess: () => { setMessage('Recipe version activated.'); refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const yieldHistory = useQuery({
    queryKey: ['kitchen', 'yield-variance', branchId, productId, version.id],
    queryFn: () => kitchenService.yieldVariances(branchId, productId, version.id),
    enabled: version.status === 'active',
  });
  const variance = useMutation({
    mutationFn: () => kitchenService.recordYieldVariance(branchId, productId, version.id, { actualYieldQuantity: Number(actualYield), reason }),
    onSuccess: result => { setMessage('Yield variance recorded: ' + result.variancePercentage + '%.'); setActualYield(''); setReason(''); void queryClient.invalidateQueries({ queryKey: ['kitchen', 'yield-variance', branchId, productId, version.id] }); },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  if (version.status === 'draft') return (
    <div className="kitchen-recipe-governance">
      <h4>Edit draft ingredients and substitutions</h4>
      {ingredients.isLoading ? <p>Loading ingredient catalog…</p> : ingredients.isError ? <p className="error-text">{apiErrorMessage(ingredients.error)}</p> : <>
        {lines.map((line, index) => {
          const selected = ingredients.data?.find(item => item.productId === line.productId);
          return <div className="form-grid" key={line.productId + '-' + index}>
            <label>Ingredient<select value={line.productId} disabled={draftLocked} onChange={event => {
              const option = ingredients.data?.find(item => item.productId === event.target.value);
              setLines(current => current.map((item, i) => i === index ? { ...item, productId: event.target.value, unitId: option?.unitId ?? item.unitId, variantId: null } : item));
            }}>{(ingredients.data ?? []).map(item => <option key={item.productId} value={item.productId}>{item.name} · {item.sku}</option>)}</select></label>
            <label>Quantity<input type="number" min="0.000001" step="0.001" value={line.quantity} disabled={draftLocked} onChange={event => setLines(current => current.map((item, i) => i === index ? { ...item, quantity: Number(event.target.value) } : item))}/></label>
            <label>Unit<input value={selected?.unitCode ?? line.unitId} readOnly /></label>
            <label>Waste %<input type="number" min="0" max="100" step="0.1" value={line.wastePercentage} disabled={draftLocked} onChange={event => setLines(current => current.map((item, i) => i === index ? { ...item, wastePercentage: Number(event.target.value) } : item))}/></label>
            <button className="table-action" disabled={draftLocked || lines.length <= 1} onClick={() => setLines(current => current.filter((_, i) => i !== index))}>Remove ingredient</button>
          </div>;
        })}
        <button className="table-action" disabled={draftLocked || !ingredients.data?.length || lines.length >= 200} onClick={() => {
          const used = new Set(lines.map(line => line.productId));
          const next = ingredients.data?.find(item => !used.has(item.productId));
          if (next) setLines(current => [...current, { productId: next.productId, unitId: next.unitId, quantity: 1, wastePercentage: 0 }]);
        }}>Add ingredient</button>
      </>}
      <label>Yield quantity<input type="number" min="0.000001" step="0.001" value={yieldQuantity} disabled={draftLocked} onChange={event => setYieldQuantity(event.target.value)}/></label>
      <label>Preparation notes<textarea value={notes} maxLength={2000} disabled={draftLocked} onChange={event => setNotes(event.target.value)}/></label>
      <div className="action-row">
        <button className="subtle-action" disabled={draftLocked || save.isPending || !lines.length || !Number.isFinite(Number(yieldQuantity)) || Number(yieldQuantity) <= 0 || lines.some(line => line.quantity <= 0 || line.wastePercentage < 0 || line.wastePercentage > 100)} onClick={() => save.mutate()}>{save.isPending ? 'Saving…' : 'Save draft'}</button>
        <button className="subtle-action" disabled={draftLocked || submit.isPending || save.isPending} onClick={() => submit.mutate()}>{submit.isPending ? 'Submitting…' : 'Submit for approval'}</button>
      </div>
      {governance.data?.approvalStatus === 'approved' ? <p className="muted-copy">Approved · from {governance.data.effectiveFromUtc ? new Date(governance.data.effectiveFromUtc).toLocaleString() : '—'} · until {governance.data.effectiveToUtc ? new Date(governance.data.effectiveToUtc).toLocaleString() : 'No end date'}</p> : <>
        <label>Effective from (local time)<input type="datetime-local" value={effectiveFrom} onChange={event => setEffectiveFrom(event.target.value)}/></label>
        <label>Effective until (optional)<input type="datetime-local" min={effectiveFrom} value={effectiveTo} onChange={event => setEffectiveTo(event.target.value)}/></label>
      </>}
      {approved && !effectiveNow && <p className="muted-copy">This approval is not currently inside its effective window.</p>}
      <div className="action-row">
        <button className="table-action" disabled={!submitted || !effectiveFrom || !effectiveRangeValid || approve.isPending || approved} onClick={() => approve.mutate()}>{approve.isPending ? 'Approving…' : approved ? 'Approved' : 'Manager approve'}</button>
        <button className="primary-action" disabled={activate.isPending || !effectiveNow} onClick={() => activate.mutate()}>{activate.isPending ? 'Activating…' : 'Activate version'}</button>
      </div>
      {message && <p role="status" className="muted-copy">{message}</p>}
    </div>
  );
  if (version.status === 'active') return (
    <div className="kitchen-recipe-governance">
      <h4>Yield variance capture</h4>
      <div className="form-grid"><label>Actual yield<input type="number" min="0.000001" step="0.001" value={actualYield} onChange={event => setActualYield(event.target.value)}/></label>
        <label>Reason<input value={reason} maxLength={500} onChange={event => setReason(event.target.value)} placeholder="Production batch variance"/></label></div>
      <button className="table-action" disabled={variance.isPending || !Number.isFinite(Number(actualYield)) || Number(actualYield) <= 0 || !reason.trim()} onClick={() => variance.mutate()}>{variance.isPending ? 'Recording…' : 'Record yield variance'}</button>
      {yieldHistory.isLoading ? <p>Loading yield history…</p> : yieldHistory.isError ? <p className="error-text">{apiErrorMessage(yieldHistory.error)}</p> : (yieldHistory.data?.length ?? 0) > 0 && <div className="table-wrap"><table className="data-table"><thead><tr><th>Recorded</th><th>Expected</th><th>Actual</th><th>Variance</th><th>Reason</th></tr></thead><tbody>{yieldHistory.data?.map((item, index) => <tr key={item.recordedAtUtc + '-' + index}><td>{new Date(item.recordedAtUtc).toLocaleString()}</td><td>{item.expectedYieldQuantity}</td><td>{item.actualYieldQuantity}</td><td>{item.varianceQuantity} ({item.variancePercentage}%)</td><td>{item.reason}</td></tr>)}</tbody></table></div>}
      {message && <p role="status" className="muted-copy">{message}</p>}
    </div>
  );
  return null;
}
