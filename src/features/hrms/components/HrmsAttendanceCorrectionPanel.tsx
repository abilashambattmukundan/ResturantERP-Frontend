import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { hrmsAdminService, hrmsService } from '../services/hrms-api';

type MyAttendance = {
  id: string; workDate: string; status: string;
  punchInUtc?: string | null; punchOutUtc?: string | null;
  lateMinutes: number; earlyDepartureMinutes: number;
};
type MyCorrection = {
  id: string; attendanceId: string; requestedStatus: string;
  requestedPunchInUtc?: string | null; requestedPunchOutUtc?: string | null;
  reason: string; status: string; decisionNote?: string | null;
  requestedAtUtc: string; decidedAtUtc?: string | null;
};
type ManagerCorrection = MyCorrection & {
  employeeId: string; employeeCode: string; firstName: string; lastName: string;
  attendanceUpdatedAtUtc: string;
};

function toLocalDateTime(value?: string | null) {
  return value ? new Date(value).toISOString().slice(0, 16) : '';
}
function toUtc(value: string) { return value ? new Date(value).toISOString() : null; }

export function HrmsAttendanceCorrectionPanel({ branchId }: { branchId: string }) {
  const qc = useQueryClient();
  const [attendanceId, setAttendanceId] = useState('');
  const [status, setStatus] = useState('Present');
  const [punchIn, setPunchIn] = useState('');
  const [punchOut, setPunchOut] = useState('');
  const [reason, setReason] = useState('');
  const [decisionNote, setDecisionNote] = useState('');
  const [message, setMessage] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const from = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  const attendance = useQuery({
    queryKey: ['hrms', 'my-attendance', branchId, from, today],
    queryFn: () => hrmsService.attendance(branchId, from, today),
  });
  const mine = useQuery({
    queryKey: ['hrms', 'my-attendance-corrections', branchId],
    queryFn: () => hrmsService.myAttendanceCorrectionRequests(branchId),
  });
  const access = useQuery({
    queryKey: ['hrms', 'access', branchId],
    queryFn: () => hrmsService.access(branchId),
  });
  const canManagePeople = (access.data as { canManagePeople?: boolean } | undefined)?.canManagePeople === true;
  const managerQueue = useQuery({
    queryKey: ['hrms', 'attendance-corrections', branchId, 'Pending'],
    queryFn: () => hrmsAdminService.attendanceCorrectionRequests(branchId, 'Pending'),
    enabled: canManagePeople,
  });

  const rows = (attendance.data ?? []) as MyAttendance[];
  const mineRows = (mine.data ?? []) as MyCorrection[];
  const pendingAttendance = useMemo(() => new Set(
    mineRows.filter(item => item.status.toLowerCase() === 'pending').map(item => item.attendanceId)
  ), [mineRows]);
  const managerRows = (managerQueue.data ?? []) as ManagerCorrection[];

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['hrms', 'my-attendance', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'my-attendance-corrections', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance-corrections', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance', branchId] }),
    ]);
  };

  const create = useMutation({
    mutationFn: () => {
      if (!attendanceId) throw new Error('Select one of your attendance records.');
      if (!reason.trim()) throw new Error('A reason is required for an attendance correction.');
      if (punchIn && punchOut && new Date(punchOut) <= new Date(punchIn))
        throw new Error('Punch-out must be later than punch-in.');
      return hrmsService.createMyAttendanceCorrectionRequest(branchId, {
        attendanceId, status, punchInUtc: toUtc(punchIn), punchOutUtc: toUtc(punchOut), reason: reason.trim(),
      });
    },
    onSuccess: async () => {
      setReason('');
      setAttendanceId('');
      setPunchIn('');
      setPunchOut('');
      setMessage('Correction request submitted for HR review.');
      await refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const cancel = useMutation({
    mutationFn: (id: string) => hrmsService.cancelMyAttendanceCorrectionRequest(branchId, id),
    onSuccess: async () => { setMessage('Pending correction request cancelled.'); await refresh(); },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const decide = useMutation({
    mutationFn: (input: { id: string; approve: boolean }) => input.approve
      ? hrmsAdminService.approveAttendanceCorrectionRequest(branchId, input.id, decisionNote.trim() || undefined)
      : hrmsAdminService.rejectAttendanceCorrectionRequest(branchId, input.id, decisionNote.trim() || undefined),
    onSuccess: async (_data, input) => {
      setDecisionNote('');
      setMessage(input.approve ? 'Attendance correction approved and applied.' : 'Attendance correction rejected.');
      await refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  return (
    <div className="hrms-correction-workspace">
      {message && <p className="notice" role="status">{message}</p>}
      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>My attendance correction requests</h2><p>Request a correction when your recorded punch or attendance status is wrong. HR reviews and audits each decision.</p></div></div>
        {attendance.isLoading || mine.isLoading ? <p>Loading your attendance…</p> : attendance.isError || mine.isError
          ? <p className="error-text">{apiErrorMessage(attendance.error ?? mine.error)}</p>
          : <>
            <div className="form-grid">
              <label>Attendance record
                <select value={attendanceId} onChange={event => {
                  const selected = rows.find(row => row.id === event.target.value);
                  setAttendanceId(event.target.value);
                  if (selected) {
                    setStatus(selected.status);
                    setPunchIn(toLocalDateTime(selected.punchInUtc));
                    setPunchOut(toLocalDateTime(selected.punchOutUtc));
                  }
                }}>
                  <option value="">Choose a recent attendance date</option>
                  {rows.map(row => <option key={row.id} value={row.id} disabled={pendingAttendance.has(row.id)}>
                    {row.workDate} · {row.status}{pendingAttendance.has(row.id) ? ' · Request pending' : ''}
                  </option>)}
                </select>
              </label>
              <label>Requested status
                <select value={status} onChange={event => setStatus(event.target.value)}>
                  {['Present','Late','HalfDay','Absent','WeeklyOff','Holiday','Leave'].map(value => <option key={value}>{value}</option>)}
                </select>
              </label>
              <label>Requested punch-in<input type="datetime-local" value={punchIn} onChange={event => setPunchIn(event.target.value)} /></label>
              <label>Requested punch-out<input type="datetime-local" value={punchOut} onChange={event => setPunchOut(event.target.value)} /></label>
              <label className="span-two">Reason<textarea rows={2} maxLength={500} value={reason} onChange={event => setReason(event.target.value)} placeholder="Explain why the attendance record should be changed." /></label>
            </div>
            <button className="primary-action" disabled={create.isPending || !attendanceId || !reason.trim()} onClick={() => create.mutate()}>
              {create.isPending ? 'Submitting…' : 'Submit correction request'}
            </button>
            <div className="table-wrap"><table className="data-table"><thead><tr><th>Requested</th><th>Status</th><th>Reason</th><th>Decision note</th><th>Action</th></tr></thead><tbody>
              {mineRows.map(item => <tr key={item.id}><td>{new Date(item.requestedAtUtc).toLocaleString()}</td><td>{item.status}</td><td>{item.reason}</td><td>{item.decisionNote || '—'}</td><td>{item.status.toLowerCase() === 'pending' ? <button className="table-action" disabled={cancel.isPending} onClick={() => cancel.mutate(item.id)}>Cancel</button> : '—'}</td></tr>)}
              {mineRows.length === 0 && <tr><td colSpan={5}>No correction requests yet.</td></tr>}
            </tbody></table></div>
          </>}
      </section>

      {canManagePeople && <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Branch correction approval queue</h2><p>Approvals revalidate that the underlying attendance has not changed since the request was made.</p></div><button className="subtle-action" onClick={() => managerQueue.refetch()}>Refresh</button></div>
        <label className="hrms-decision-note">Decision note<input value={decisionNote} maxLength={500} onChange={event => setDecisionNote(event.target.value)} placeholder="Optional approval or rejection note" /></label>
        {managerQueue.isLoading ? <p>Loading approval queue…</p> : managerQueue.isError ? <p className="error-text">{apiErrorMessage(managerQueue.error)}</p> :
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Attendance</th><th>Requested values</th><th>Reason</th><th>Actions</th></tr></thead><tbody>
            {managerRows.map(item => <tr key={item.id}><td>{item.firstName} {item.lastName}<small className="table-sub">{item.employeeCode}</small></td><td>{item.attendanceUpdatedAtUtc ? new Date(item.attendanceUpdatedAtUtc).toLocaleString() : '—'}</td><td>{item.requestedStatus}<small className="table-sub">In: {item.requestedPunchInUtc ? new Date(item.requestedPunchInUtc).toLocaleString() : '—'} · Out: {item.requestedPunchOutUtc ? new Date(item.requestedPunchOutUtc).toLocaleString() : '—'}</small></td><td>{item.reason}</td><td><div className="action-row"><button className="table-action" disabled={decide.isPending} onClick={() => decide.mutate({ id: item.id, approve: true })}>Approve</button><button className="table-action" disabled={decide.isPending} onClick={() => decide.mutate({ id: item.id, approve: false })}>Reject</button></div></td></tr>)}
            {managerRows.length === 0 && <tr><td colSpan={5}>No pending correction requests.</td></tr>}
          </tbody></table></div>}
      </section>}
    </div>
  );
}
