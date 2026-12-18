import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { hrmsAdminService, hrmsService } from '../services/hrms-api';
import { useHrmsBranchAttendance } from '../hooks/use-hrms-attendance';
import { useQuery } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { HrmsAttendanceSecurityPanel } from '../components/HrmsAttendanceSecurityPanel';
import { HrmsAttendanceCorrectionPanel } from '../components/HrmsAttendanceCorrectionPanel';

type Attendance = { id: string; employeeCode: string; firstName: string; lastName: string; workDate: string; punchInUtc?: string | null; punchOutUtc?: string | null; lateMinutes: number; earlyDepartureMinutes: number; overtimeMinutes: number; status: string; isManual: boolean };
type Overtime = { attendanceId: string; employeeCode: string; employeeName: string; workDate: string; overtimeMinutes: number; status: string };

const today = new Date().toISOString().slice(0, 10);

export function HrmsAttendancePage() {
  const qc = useQueryClient();
  const branchId = useCurrentBranchId();
  const [date, setDate] = useState(today);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [message, setMessage] = useState('');
  const [correction, setCorrection] = useState<{ id: string; status: string; punchIn: string; punchOut: string; note: string } | null>(null);
  const pendingPunchKeys = useRef<{ in: string | null; out: string | null }>({ in: null, out: null });

  const access = useQuery({
    queryKey: ['hrms', 'access', branchId],
    queryFn: () => hrmsService.access(branchId),
    enabled: Boolean(branchId),
    retry: false,
  });
  const canManagePeople = (access.data as { canManagePeople?: boolean } | undefined)?.canManagePeople === true;
  const myProfile = useQuery({
    queryKey: ['hrms', 'my-profile', branchId],
    queryFn: () => hrmsService.myProfile(branchId),
    enabled: Boolean(branchId),
    retry: false,
  });

  const rows = useHrmsBranchAttendance(branchId, date, canManagePeople);
  const overtime = useQuery({
    queryKey: ['hrms', 'overtime', branchId, from, to],
    queryFn: () => hrmsAdminService.overtime(branchId, from, to),
    enabled: Boolean(branchId && canManagePeople && from && to && from <= to),
  });
  const locationRequirement = useQuery({
    queryKey: ['hrms', 'attendance-location-requirement', branchId],
    queryFn: () => hrmsAdminService.attendanceLocationRequirement(branchId),
    enabled: Boolean(branchId && myProfile.data),
  });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'overtime', branchId] }),
    ]);
  };
  const punch = useMutation({
    mutationFn: async (kind: 'in' | 'out') => {
      let location: { latitude: number; longitude: number; accuracyMeters: number; capturedAtUtc: string } | undefined;
      if ((locationRequirement.data as { required?: boolean } | undefined)?.required) {
        if (!navigator.geolocation) throw new Error('This browser does not support location access required by this branch.');
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, error => reject(new Error(
            error.code === error.PERMISSION_DENIED
              ? 'Location permission was denied. Allow location access to record attendance.'
              : error.code === error.TIMEOUT
                ? 'Location lookup timed out. Try again in an area with a clearer GPS signal.'
                : 'The browser could not determine your current location.'
          )), { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
        });
        location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: Math.ceil(position.coords.accuracy),
          capturedAtUtc: new Date(position.timestamp).toISOString(),
        };
      }
      const idempotencyKey = pendingPunchKeys.current[kind] ??
        (pendingPunchKeys.current[kind] = crypto.randomUUID());
      return kind === 'in'
        ? hrmsAdminService.punchIn(branchId, location, idempotencyKey)
        : hrmsAdminService.punchOut(branchId, location, idempotencyKey);
    },
    onSuccess: async (_, kind) => {
      pendingPunchKeys.current[kind] = null;
      setMessage('Attendance punch accepted.');
      await refresh();
    },
    onError: reason => setMessage(apiErrorMessage(reason)),
  });
  const markAbsent = useMutation({
    mutationFn: () => hrmsAdminService.markAbsent(branchId, date),
    onSuccess: async () => { setMessage('Absence processing completed by HRMS.'); await refresh(); },
    onError: reason => setMessage(apiErrorMessage(reason)),
  });
  const saveCorrection = useMutation({
    mutationFn: () => {
      if (!correction) throw new Error('Select an attendance record to correct.');
      return hrmsAdminService.correctAttendance(branchId, correction.id, {
        status: correction.status,
        punchInUtc: correction.punchIn ? new Date(correction.punchIn).toISOString() : null,
        punchOutUtc: correction.punchOut ? new Date(correction.punchOut).toISOString() : null,
        note: correction.note,
      });
    },
    onSuccess: async () => { setMessage('Attendance correction saved.'); setCorrection(null); await refresh(); },
    onError: reason => setMessage(apiErrorMessage(reason)),
  });
  const decideOvertime = useMutation({
    mutationFn: (input: { attendanceId: string; approve: boolean }) => input.approve
      ? hrmsAdminService.approveOvertime(branchId, input.attendanceId, 'Approved in HRMS attendance workspace')
      : hrmsAdminService.rejectOvertime(branchId, input.attendanceId, 'Rejected in HRMS attendance workspace'),
    onSuccess: async () => { setMessage('Overtime decision saved.'); await refresh(); },
    onError: reason => setMessage(apiErrorMessage(reason)),
  });

  const items = (rows.data ?? []) as Attendance[];
  const overtimeRows = (overtime.data ?? []) as Overtime[];
  if (!branchId) return <div className="feature-page"><h1>Attendance</h1><div className="notice">Select an HRMS branch first.</div></div>;

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>TIME & ATTENDANCE</div><h1>Attendance control</h1><p>Employee punches, late arrivals, early departures, absences, overtime and corrections.</p></div><input type="date" value={date} onChange={event => setDate(event.target.value)}/></div>
    {message && <p className={message.includes('accepted') || message.includes('saved') || message.includes('completed') ? 'success-text' : 'error-text'} role="status">{message}</p>}

    {myProfile.data && <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>My attendance actions</h2><p>Employee punches are resolved against the authenticated RestaurantERP account and linked employee record.</p></div></div>
      <div className="action-row"><button className="primary-action" disabled={punch.isPending || locationRequirement.isLoading} onClick={() => punch.mutate('in')}>Punch in</button><button className="subtle-action" disabled={punch.isPending || locationRequirement.isLoading} onClick={() => punch.mutate('out')}>Punch out</button></div>
      {(locationRequirement.data as { required?: boolean } | undefined)?.required && <p className="notice">This branch requires a fresh GPS location for punches. Your browser will request location access only when you punch in or out.</p>}
      {locationRequirement.isError && <p className="error-text">{apiErrorMessage(locationRequirement.error)}</p>}
    </section>}

    {canManagePeople && <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Branch attendance register</h2><p>Manager actions are validated by the HRMS API and audited.</p></div><div className="action-row"><button className="subtle-action" disabled={markAbsent.isPending} onClick={() => markAbsent.mutate()}>Process absences for date</button><button className="subtle-action" onClick={() => rows.refetch()}>Refresh</button></div></div>
      {rows.isLoading ? <div className="empty-state">Loading attendance…</div> : rows.isError ? <div className="error-state">{apiErrorMessage(rows.error)}</div> : items.length === 0 ? <div className="empty-state">No attendance entries are recorded for this date.</div> :
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Status</th><th>Punch in</th><th>Punch out</th><th>Late</th><th>Early</th><th>Overtime</th><th>Source</th><th>Action</th></tr></thead><tbody>{items.map(item => <tr key={item.id}><td><b>{item.firstName} {item.lastName}</b><small className="table-sub">{item.employeeCode}</small></td><td>{item.status}</td><td>{item.punchInUtc ? new Date(item.punchInUtc).toLocaleTimeString() : '—'}</td><td>{item.punchOutUtc ? new Date(item.punchOutUtc).toLocaleTimeString() : '—'}</td><td>{item.lateMinutes}m</td><td>{item.earlyDepartureMinutes}m</td><td>{item.overtimeMinutes}m</td><td>{item.isManual ? 'Manual' : 'Punch'}</td><td><button className="table-action" onClick={() => setCorrection({ id: item.id, status: item.status, punchIn: item.punchInUtc ? new Date(item.punchInUtc).toISOString().slice(0, 16) : '', punchOut: item.punchOutUtc ? new Date(item.punchOutUtc).toISOString().slice(0, 16) : '', note: '' })}>Correct</button></td></tr>)}</tbody></table></div>}
      {correction && <div className="feature-panel correction-panel"><div className="feature-panel-heading"><div><h2>Correct attendance record</h2><p>Every correction requires an audit note.</p></div><button className="subtle-action" onClick={() => setCorrection(null)}>Cancel</button></div><div className="form-grid"><label>Status<select value={correction.status} onChange={event => setCorrection(value => value && ({ ...value, status: event.target.value }))}>{['Present','Absent','HalfDay','OnLeave','WeeklyOff','Holiday'].map(status => <option key={status}>{status}</option>)}</select></label><label>Punch in<input type="datetime-local" value={correction.punchIn} onChange={event => setCorrection(value => value && ({ ...value, punchIn: event.target.value }))}/></label><label>Punch out<input type="datetime-local" value={correction.punchOut} onChange={event => setCorrection(value => value && ({ ...value, punchOut: event.target.value }))}/></label><label className="span-two">Audit note<textarea rows={2} value={correction.note} onChange={event => setCorrection(value => value && ({ ...value, note: event.target.value }))}/></label></div><button className="primary-action" disabled={saveCorrection.isPending || !correction.note.trim()} onClick={() => saveCorrection.mutate()}>Save correction</button></div>}
    </section>}

    {canManagePeople && <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Overtime approval queue</h2><p>Only approved overtime is included in payroll calculations.</p></div><button className="subtle-action" onClick={() => overtime.refetch()}>Refresh</button></div>
      <div className="form-grid"><label>From<input type="date" value={from} onChange={event => setFrom(event.target.value)}/></label><label>To<input type="date" value={to} onChange={event => setTo(event.target.value)}/></label></div>
      {overtime.isLoading ? <div className="empty-state">Loading overtime…</div> : overtime.isError ? <div className="error-state">{apiErrorMessage(overtime.error)}</div> : overtimeRows.length === 0 ? <div className="empty-state">No overtime records found for this period.</div> :
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Work date</th><th>Overtime</th><th>Status</th><th>Decision</th></tr></thead><tbody>{overtimeRows.map(item => <tr key={item.attendanceId}><td>{item.employeeName || item.employeeCode}</td><td>{item.workDate}</td><td>{item.overtimeMinutes}m</td><td>{item.status}</td><td>{item.status.toLowerCase() === 'pending' ? <div className="action-row"><button className="table-action" disabled={decideOvertime.isPending} onClick={() => decideOvertime.mutate({ attendanceId: item.attendanceId, approve: true })}>Approve</button><button className="table-action" disabled={decideOvertime.isPending} onClick={() => decideOvertime.mutate({ attendanceId: item.attendanceId, approve: false })}>Reject</button></div> : '—'}</td></tr>)}</tbody></table></div>}
    </section>}

    <HrmsAttendanceCorrectionPanel branchId={branchId} />
    <HrmsAttendanceSecurityPanel branchId={branchId} />
  </div>;
}
