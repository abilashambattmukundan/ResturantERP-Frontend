import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { operationsShiftsService, type OperationalShift } from '../services/operations-shifts-api';

function localDateValue() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function formatDate(value: string) {
  return new Date(value).toLocaleString();
}

export function OperationsShiftsPage() {
  const branchId = useCurrentBranchId();
  const queryClient = useQueryClient();
  const [name, setName] = useState('Morning operations');
  const [date, setDate] = useState(localDateValue());
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [openingNotes, setOpeningNotes] = useState('');
  const [closingNotes, setClosingNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [error, setError] = useState('');

  const shifts = useQuery({
    queryKey: ['operations', 'shifts', branchId],
    queryFn: () => operationsShiftsService.list(branchId),
    enabled: Boolean(branchId),
  });

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['operations', 'shifts', branchId] });
    await queryClient.invalidateQueries({ queryKey: ['operations', 'pulse-summary', branchId] });
  };

  const schedule = useMutation({
    mutationFn: () => operationsShiftsService.schedule(branchId, {
      name,
      plannedStartUtc: new Date(date + 'T' + startTime).toISOString(),
      plannedEndUtc: new Date(date + 'T' + endTime).toISOString(),
      openingNotes: openingNotes.trim() || null,
    }),
    onSuccess: async () => {
      setName('Morning operations');
      setOpeningNotes('');
      setError('');
      await refresh();
    },
    onError: reason => setError(apiErrorMessage(reason)),
  });

  const action = useMutation({
    mutationFn: async (input: { id: string; action: 'start' | 'complete' | 'cancel' }) => {
      if (input.action === 'start') return operationsShiftsService.start(branchId, input.id);
      if (input.action === 'complete') return operationsShiftsService.complete(branchId, input.id, closingNotes.trim() || null);
      return operationsShiftsService.cancel(branchId, input.id, cancelReason.trim());
    },
    onSuccess: async () => {
      setClosingNotes('');
      setCancelReason('');
      setError('');
      await refresh();
    },
    onError: reason => setError(apiErrorMessage(reason)),
  });

  const rows = useMemo(() => (shifts.data ?? []) as OperationalShift[], [shifts.data]);

  if (!branchId) return <div className="feature-page"><h1>Shift management</h1><div className="notice">Select an Operations-authorized branch first.</div></div>;

  return <div className="feature-page">
    <div className="page-heading">
      <div><div className="eyebrow"><span className="eyebrow-line" />BRANCH CONTROL</div><h1>Shift management</h1><p>Schedule and control the branch's operational shift handovers.</p></div>
      <button className="subtle-action" onClick={() => shifts.refetch()}>Refresh shifts</button>
    </div>
    {error && <p className="error-text" role="alert">{error}</p>}
    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Schedule a shift</h2><p>Times are entered in your device's local time and stored by the server in UTC.</p></div></div>
      <div className="form-grid">
        <label>Shift name<input value={name} maxLength={100} onChange={event => setName(event.target.value)} /></label>
        <label>Shift date<input type="date" value={date} onChange={event => setDate(event.target.value)} /></label>
        <label>Planned start<input type="time" value={startTime} onChange={event => setStartTime(event.target.value)} /></label>
        <label>Planned end<input type="time" value={endTime} onChange={event => setEndTime(event.target.value)} /></label>
        <label className="span-two">Opening briefing<textarea value={openingNotes} maxLength={1000} onChange={event => setOpeningNotes(event.target.value)} /></label>
      </div>
      <button className="primary-action" disabled={schedule.isPending || !name.trim() || !date || !startTime || !endTime} onClick={() => schedule.mutate()}>
        {schedule.isPending ? 'Scheduling…' : 'Schedule shift'}
      </button>
    </section>

    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Branch shifts</h2><p>{rows.length} shifts in the current schedule window.</p></div></div>
      {shifts.isLoading ? <div className="empty-state">Loading branch shifts…</div>
        : shifts.isError ? <div className="error-state">{apiErrorMessage(shifts.error)}</div>
        : rows.length === 0 ? <div className="empty-state">No operational shifts are scheduled.</div>
        : <div className="table-wrap"><table className="data-table">
          <thead><tr><th>Shift</th><th>Planned window</th><th>Status</th><th>Handover</th><th>Actions</th></tr></thead>
          <tbody>{rows.map(shift => <tr key={shift.id}>
            <td><b>{shift.name}</b><small className="table-subtext">{shift.id.slice(0, 8)}</small></td>
            <td>{formatDate(shift.plannedStartUtc)}<small className="table-subtext">to {formatDate(shift.plannedEndUtc)}</small></td>
            <td><span className="status-pill">{shift.status}</span></td>
            <td>{shift.closingNotes || shift.openingNotes || '—'}</td>
            <td><div className="table-actions">
              {shift.status === 'scheduled' && <button className="table-action" disabled={action.isPending} onClick={() => action.mutate({ id: shift.id, action: 'start' })}>Start</button>}
              {shift.status === 'active' && <button className="table-action" disabled={action.isPending || !closingNotes.trim()} onClick={() => action.mutate({ id: shift.id, action: 'complete' })}>Complete</button>}
              {shift.status === 'scheduled' && <button className="table-action danger" disabled={action.isPending || !cancelReason.trim()} onClick={() => action.mutate({ id: shift.id, action: 'cancel' })}>Cancel</button>}
            </div></td>
          </tr>)}</tbody>
        </table></div>}
      <div className="form-grid shift-handover-fields">
        <label>Closing handover notes<textarea value={closingNotes} maxLength={2000} onChange={event => setClosingNotes(event.target.value)} placeholder="Required before completing an active shift" /></label>
        <label>Cancellation reason<input value={cancelReason} maxLength={500} onChange={event => setCancelReason(event.target.value)} placeholder="Required before cancelling a scheduled shift" /></label>
      </div>
    </section>
  </div>;
}
