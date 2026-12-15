import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { kitchenService, type KitchenDispatchTicket, type KitchenStation } from '../services/kitchen-api';

export function KitchenDispatchTicketActions({
  branchId, ticket, stationId, stations,
}: {
  branchId: string; ticket: KitchenDispatchTicket; stationId: string | null; stations: KitchenStation[];
}) {
  const queryClient = useQueryClient();
  const [targetStationId, setTargetStationId] = useState(stationId ?? '');
  const [priority, setPriority] = useState(ticket.isManuallyPrioritized ? String(ticket.priorityScore) : '');
  const [message, setMessage] = useState('');
  const update = useMutation({
    mutationFn: () => kitchenService.updateDispatch(branchId, ticket.ticketId, {
      setStation: true, stationId: targetStationId || null,
      setPriorityOverride: true, priorityOverride: priority.trim() ? Number(priority) : null,
    }),
    onSuccess: () => {
      setMessage('Dispatch changes saved.');
      void queryClient.invalidateQueries({ queryKey: ['kitchen', 'dispatch-board', branchId] });
      void queryClient.invalidateQueries({ queryKey: ['kitchen', 'tickets', branchId] });
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  return (
    <details className="kitchen-dispatch-actions">
      <summary>Dispatch controls</summary>
      <label>Assign station<select value={targetStationId} onChange={event => setTargetStationId(event.target.value)}>
        <option value="">Unassigned</option>
        {stations.filter(station => station.isActive).map(station => <option key={station.id} value={station.id}>{station.name}</option>)}
      </select></label>
      <label>Manual priority score<input type="number" min="0" max="10000" step="0.1" value={priority} onChange={event => setPriority(event.target.value)} placeholder="Automatic" /></label>
      <button className="table-action" disabled={update.isPending || (priority.trim() !== '' && (!Number.isFinite(Number(priority)) || Number(priority) < 0 || Number(priority) > 10000))} onClick={() => update.mutate()}>
        {update.isPending ? 'Saving…' : 'Save dispatch changes'}
      </button>
      {message && <small role="status">{message}</small>}
    </details>
  );
}
