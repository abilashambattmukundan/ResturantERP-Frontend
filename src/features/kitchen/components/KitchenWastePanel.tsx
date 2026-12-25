import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { kitchenService } from '../services/kitchen-api';

export function KitchenWastePanel({ branchId }: { branchId: string }) {
  const queryClient = useQueryClient();
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [category, setCategory] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const categories = useQuery({
    queryKey: ['kitchen', 'waste-categories', branchId],
    queryFn: () => kitchenService.wasteCategories(branchId),
    enabled: Boolean(branchId),
  });
  const batches = useQuery({
    queryKey: ['kitchen', 'waste-batches', branchId],
    queryFn: () => kitchenService.wasteBatches(branchId),
    enabled: Boolean(branchId),
  });
  const batchId = selectedBatchId || batches.data?.[0]?.batchId || '';
  const selectedBatch = batches.data?.find(batch => batch.batchId === batchId);
  const selectedCategory = category || (selectedBatch?.isExpired ? 'Expired' : categories.data?.[0] || '');
  const createWaste = useMutation({
    mutationFn: () => kitchenService.createWasteRecord(branchId, {
      idempotencyKey: crypto.randomUUID(),
      category: selectedCategory,
      reason: reason.trim(),
      items: [{ batchId, quantity: Number(quantity) }],
    }),
    onSuccess: record => {
      setMessage('Waste record ' + record.wasteNumber + ' posted to inventory.');
      setReason('');
      setQuantity('1');
      void queryClient.invalidateQueries({ queryKey: ['kitchen', 'waste-batches', branchId] });
      void queryClient.invalidateQueries({ queryKey: ['kitchen', 'dispatch-board', branchId] });
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  return (
    <section className="kitchen-waste-panel">
      <div className="feature-panel-heading"><div><h2>Kitchen waste capture</h2><p>Record preparation loss, expired stock or quarantined ingredients. Posted quantities flow into the shared inventory waste ledger.</p></div><Trash2 size={19}/></div>
      {batches.isError && <p className="error-text">{apiErrorMessage(batches.error)}</p>}
      {categories.isError && <p className="error-text">{apiErrorMessage(categories.error)}</p>}
      {(batches.data?.length ?? 0) === 0 && !batches.isLoading ? <p className="muted-copy">No stock batches with an unreserved quantity are available for waste capture.</p> :
        <div className="kitchen-waste-form">
          <label>Ingredient batch<select value={batchId} onChange={event => {
            const nextBatchId = event.target.value;
            const nextBatch = batches.data?.find(batch => batch.batchId === nextBatchId);
            setSelectedBatchId(nextBatchId);
            setCategory(nextBatch?.isExpired ? 'Expired' : '');
          }}>
            {(batches.data ?? []).map(batch => <option key={batch.batchId} value={batch.batchId}>{batch.isExpired ? 'EXPIRED · ' : batch.status.toLowerCase() === 'quarantined' ? 'QUARANTINED · ' : ''}{batch.productName} · {batch.batchNumber} · {batch.availableQuantity} {batch.unitCode} available</option>)}
          </select></label>
          <label>Waste category<select value={selectedCategory} onChange={event => setCategory(event.target.value)}>
            {(categories.data ?? []).map(value => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
          </select></label>
          <label>Quantity<input type="number" min="0.000001" step="0.001" max={selectedBatch?.availableQuantity ?? undefined} value={quantity} onChange={event => setQuantity(event.target.value)}/></label>
          <label className="kitchen-waste-reason">Reason<textarea rows={2} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} placeholder="Describe the preparation loss or waste reason."/></label>
          <button className="primary-action" disabled={createWaste.isPending || !batchId || !selectedCategory || !reason.trim() || !Number.isFinite(Number(quantity)) || Number(quantity) <= 0 || Number(quantity) > (selectedBatch?.availableQuantity ?? 0)} onClick={() => createWaste.mutate()}>
            {createWaste.isPending ? 'Posting waste…' : 'Post waste record'}
          </button>
        </div>}
      {message && <p className="muted-copy" role="status">{message}</p>}
      <p className="kitchen-waste-note"><AlertTriangle size={13}/> Posting is idempotent and checks the unreserved batch balance inside a serializable transaction.</p>
    </section>
  );
}
