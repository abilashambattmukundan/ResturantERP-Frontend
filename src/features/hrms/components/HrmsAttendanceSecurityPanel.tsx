import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getIdentityMe } from '../../../lib/identity';
import { apiErrorMessage } from '../../../lib/api';
import { hrmsAttendanceSecurityService, hrmsService, type HrmsAttendanceCorrectionRequest, type HrmsAttendanceDevice } from '../services/hrms-api';

type Props = { branchId: string };
type PersonalAttendance = {
  id: string;
  workDate: string;
  status: string;
  punchInUtc?: string | null;
  punchOutUtc?: string | null;
};
type EmployeeOption = { id: string; employeeCode: string; firstName: string; lastName: string };

const today = new Date().toISOString().slice(0, 10);
const dateFrom = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

export function HrmsAttendanceSecurityPanel({ branchId }: Props) {
  const qc = useQueryClient();
  const identity = useQuery({ queryKey: ['identity', 'me'], queryFn: getIdentityMe });
  const profile = useQuery({
    queryKey: ['hrms', 'my-profile', branchId],
    queryFn: () => hrmsService.myProfile(branchId),
    enabled: Boolean(branchId),
  });
  const personalAttendance = useQuery({
    queryKey: ['hrms', 'my-attendance', branchId, dateFrom, today],
    queryFn: () => hrmsService.attendance(branchId, dateFrom, today),
    enabled: Boolean(branchId && profile.isSuccess),
  });
  const myRequests = useQuery({
    queryKey: ['hrms', 'my-correction-requests', branchId],
    queryFn: () => hrmsAttendanceSecurityService.myCorrectionRequests(branchId),
    enabled: Boolean(branchId && profile.isSuccess),
  });
  const canManagePeople = identity.data?.isOrganizationAdmin === true ||
    identity.data?.branchRoles?.some(x => x.branchId === branchId && ['BranchManager', 'HrManager'].includes(x.role)) === true;
  const devices = useQuery({
    queryKey: ['hrms', 'attendance-devices', branchId],
    queryFn: () => hrmsAttendanceSecurityService.devices(branchId),
    enabled: Boolean(branchId && canManagePeople),
  });
  const managerRequests = useQuery({
    queryKey: ['hrms', 'attendance-correction-queue', branchId],
    queryFn: () => hrmsAttendanceSecurityService.correctionRequests(branchId, 'pending'),
    enabled: Boolean(branchId && canManagePeople),
  });
  const employees = useQuery({
    queryKey: ['hrms', 'employees-for-pin-reset', branchId],
    queryFn: () => hrmsService.employees(branchId),
    enabled: Boolean(branchId && canManagePeople),
  });
  const locationPolicy = useQuery({
    queryKey: ['hrms', 'attendance-location-policy', branchId],
    queryFn: () => hrmsAttendanceSecurityService.locationPolicy(branchId),
    enabled: Boolean(branchId && canManagePeople),
  });

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [oneTimeCredential, setOneTimeCredential] = useState('');
  const [deviceIdForQr, setDeviceIdForQr] = useState('');
  const [challenge, setChallenge] = useState<{ token: string; expiresAtUtc: string; deviceId: string } | null>(null);
  const [pin, setPin] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [verifyPin, setVerifyPin] = useState('');
  const [pinVerified, setPinVerified] = useState(false);
  const [resetEmployeeId, setResetEmployeeId] = useState('');
  const [resetPin, setResetPin] = useState('');
  const [requestForm, setRequestForm] = useState({
    attendanceId: '', status: 'Present', punchIn: '', punchOut: '', reason: '',
  });
  const [decisionNotes, setDecisionNotes] = useState<Record<string, string>>({});
  const [locationForm, setLocationForm] = useState({
    latitude: '',
    longitude: '',
    radiusMeters: '150',
    maximumAccuracyMeters: '50',
    isEnabled: false,
  });
  useEffect(() => {
    if (!locationPolicy.data) return;
    setLocationForm({
      latitude: locationPolicy.data.latitude == null ? '' : String(locationPolicy.data.latitude),
      longitude: locationPolicy.data.longitude == null ? '' : String(locationPolicy.data.longitude),
      radiusMeters: String(locationPolicy.data.radiusMeters ?? 150),
      maximumAccuracyMeters: String(locationPolicy.data.maximumAccuracyMeters ?? 50),
      isEnabled: locationPolicy.data.isEnabled === true,
    });
  }, [locationPolicy.data]);

  const reportError = (reason: unknown) => {
    setStatusMessage('');
    setErrorMessage(apiErrorMessage(reason));
  };
  const reportSuccess = (message: string) => {
    setErrorMessage('');
    setStatusMessage(message);
  };
  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance-devices', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'my-correction-requests', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance-correction-queue', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'my-attendance', branchId] }),
    ]);
  };

  const enroll = useMutation({
    mutationFn: () => hrmsAttendanceSecurityService.enrollDevice(branchId, deviceName.trim()),
    onSuccess: async result => {
      setDeviceName('');
      setOneTimeCredential(result.credential);
      reportSuccess('Device enrolled. Copy and store this credential in the kiosk secret store; it will not be shown again.');
      await refresh();
    },
    onError: reportError,
  });
  const rotate = useMutation({
    mutationFn: (id: string) => hrmsAttendanceSecurityService.rotateDevice(branchId, id),
    onSuccess: async result => {
      setOneTimeCredential(result.credential);
      reportSuccess('Device credential rotated. The previous credential is no longer valid.');
      await refresh();
    },
    onError: reportError,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => hrmsAttendanceSecurityService.revokeDevice(branchId, id),
    onSuccess: async () => {
      setOneTimeCredential('');
      reportSuccess('Attendance device revoked.');
      await refresh();
    },
    onError: reportError,
  });
  const issueChallenge = useMutation({
    mutationFn: () => hrmsAttendanceSecurityService.issueQrChallenge(branchId, deviceIdForQr.trim()),
    onSuccess: result => {
      setChallenge(result);
      reportSuccess('One-time QR challenge issued. It expires after 60 seconds and can only be redeemed once.');
    },
    onError: reportError,
  });
  const savePin = useMutation({
    mutationFn: () => hrmsAttendanceSecurityService.setMyPin(branchId, pin, currentPin || undefined),
    onSuccess: () => {
      setPin('');
      setCurrentPin('');
      reportSuccess('Attendance PIN saved securely.');
      setPinVerified(false);
    },
    onError: reportError,
  });
  const verify = useMutation({
    mutationFn: () => hrmsAttendanceSecurityService.verifyMyPin(branchId, verifyPin),
    onSuccess: () => {
      setPinVerified(true);
      setVerifyPin('');
      reportSuccess('Attendance PIN verified.');
    },
    onError: reason => { setPinVerified(false); reportError(reason); },
  });
  const reset = useMutation({
    mutationFn: () => hrmsAttendanceSecurityService.resetEmployeePin(branchId, resetEmployeeId, resetPin),
    onSuccess: () => {
      setResetEmployeeId('');
      setResetPin('');
      reportSuccess('Employee attendance PIN reset. Share it through an approved private channel.');
    },
    onError: reportError,
  });
  const submitCorrection = useMutation({
    mutationFn: () => {
      if (!requestForm.attendanceId) throw new Error('Select an attendance record.');
      if (!requestForm.reason.trim()) throw new Error('Enter a reason for the correction request.');
      return hrmsAttendanceSecurityService.createMyCorrectionRequest(branchId, {
        attendanceId: requestForm.attendanceId,
        status: requestForm.status,
        punchInUtc: requestForm.punchIn ? new Date(requestForm.punchIn).toISOString() : null,
        punchOutUtc: requestForm.punchOut ? new Date(requestForm.punchOut).toISOString() : null,
        reason: requestForm.reason.trim(),
      });
    },
    onSuccess: async () => {
      setRequestForm({ attendanceId: '', status: 'Present', punchIn: '', punchOut: '', reason: '' });
      reportSuccess('Attendance correction request submitted for HR review.');
      await refresh();
    },
    onError: reportError,
  });
  const cancelRequest = useMutation({
    mutationFn: (id: string) => hrmsAttendanceSecurityService.cancelMyCorrectionRequest(branchId, id),
    onSuccess: async () => { reportSuccess('Attendance correction request cancelled.'); await refresh(); },
    onError: reportError,
  });
  const decideRequest = useMutation({
    mutationFn: (input: { id: string; approve: boolean }) => input.approve
      ? hrmsAttendanceSecurityService.approveCorrectionRequest(branchId, input.id, decisionNotes[input.id])
      : hrmsAttendanceSecurityService.rejectCorrectionRequest(branchId, input.id, decisionNotes[input.id]),
    onSuccess: async () => { reportSuccess('Attendance correction decision saved.'); await refresh(); },
    onError: reportError,
  });
  const saveLocationPolicy = useMutation({
    mutationFn: () => {
      const latitude = Number(locationForm.latitude);
      const longitude = Number(locationForm.longitude);
      const radiusMeters = Number(locationForm.radiusMeters);
      const maximumAccuracyMeters = Number(locationForm.maximumAccuracyMeters);
      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) throw new Error('Latitude must be between -90 and 90.');
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) throw new Error('Longitude must be between -180 and 180.');
      if (!Number.isInteger(radiusMeters) || radiusMeters < 10 || radiusMeters > 5000) throw new Error('Radius must be between 10 and 5,000 metres.');
      if (!Number.isInteger(maximumAccuracyMeters) || maximumAccuracyMeters < 1 || maximumAccuracyMeters > 1000) throw new Error('Maximum GPS accuracy must be between 1 and 1,000 metres.');
      return hrmsAttendanceSecurityService.saveLocationPolicy(branchId, {
        latitude, longitude, radiusMeters, maximumAccuracyMeters, isEnabled: locationForm.isEnabled,
      });
    },
    onSuccess: async () => { reportSuccess('Attendance location policy saved.'); await refresh(); await locationPolicy.refetch(); },
    onError: reportError,
  });

  const attendanceRows = (personalAttendance.data ?? []) as PersonalAttendance[];
  const requestRows = (myRequests.data ?? []) as HrmsAttendanceCorrectionRequest[];
  const deviceRows = (devices.data ?? []) as HrmsAttendanceDevice[];
  const correctionRows = (managerRequests.data ?? []) as HrmsAttendanceCorrectionRequest[];
  const employeeRows = (employees.data ?? []) as EmployeeOption[];
  const busy = enroll.isPending || rotate.isPending || revoke.isPending || issueChallenge.isPending ||
    savePin.isPending || verify.isPending || reset.isPending || submitCorrection.isPending ||
    cancelRequest.isPending || decideRequest.isPending || saveLocationPolicy.isPending;

  return <div className="feature-page">
    {errorMessage && <p className="error-text" role="alert">{errorMessage}</p>}
    {statusMessage && <p className="success-text" role="status">{statusMessage}</p>}

    {profile.isLoading && <div className="empty-state">Loading employee security profile…</div>}
    {profile.isError && <div className="notice">{apiErrorMessage(profile.error)}</div>}

    {profile.isSuccess && <>
      <section className="feature-panel">
        <div className="feature-panel-heading">
          <div><h2>Employee attendance security</h2><p>Manage your attendance PIN and create short-lived QR challenges for an enrolled branch kiosk.</p></div>
          <span className="status-pill">RestaurantERP account</span>
        </div>
        <div className="feature-columns">
          <section>
            <h3>Personal PIN</h3>
            <div className="form-grid">
              <label>Current PIN (required when changing)<input type="password" inputMode="numeric" autoComplete="current-password" maxLength={6} value={currentPin} onChange={e => setCurrentPin(e.target.value.replace(/\D/g, ''))}/></label>
              <label>New six-digit PIN<input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))}/></label>
            </div>
            <button className="primary-action" disabled={busy || pin.length !== 6} onClick={() => savePin.mutate()}>Save attendance PIN</button>
            <div className="form-grid"><label>Verify PIN<input type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={verifyPin} onChange={e => { setVerifyPin(e.target.value.replace(/\D/g, '')); setPinVerified(false); }}/></label></div>
            <button className="subtle-action" disabled={busy || verifyPin.length !== 6} onClick={() => verify.mutate()}>Verify PIN</button>
            {pinVerified && <span className="status-pill">Verified</span>}
          </section>
          <section>
            <h3>Kiosk QR challenge</h3>
            <p className="muted">Enter the device ID configured by your HR manager. The token is short-lived and single-use.</p>
            <label>Kiosk device ID<input value={deviceIdForQr} onChange={e => setDeviceIdForQr(e.target.value)} placeholder="Device ID"/></label>
            <button className="primary-action" disabled={busy || !deviceIdForQr.trim()} onClick={() => issueChallenge.mutate()}>Generate QR challenge token</button>
            {challenge && <div className="notice"><b>One-time challenge token</b><p><code>{challenge.token}</code></p><p>Device: {challenge.deviceId}</p><p>Expires: {new Date(challenge.expiresAtUtc).toLocaleTimeString()}</p><button className="subtle-action" onClick={() => { void navigator.clipboard?.writeText(challenge.token); }}>Copy challenge</button></div>}
          </section>
        </div>
      </section>

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>My attendance correction requests</h2><p>Submit a correction for an attendance record linked to your employee account. HR will review the request.</p></div></div>
        <div className="form-grid">
          <label className="span-two">Attendance record
            <select value={requestForm.attendanceId} onChange={e => {
              const selected = attendanceRows.find(x => x.id === e.target.value);
              setRequestForm(v => ({ ...v, attendanceId: e.target.value, status: selected?.status ?? v.status,
                punchIn: selected?.punchInUtc ? new Date(selected.punchInUtc).toISOString().slice(0,16) : '',
                punchOut: selected?.punchOutUtc ? new Date(selected.punchOutUtc).toISOString().slice(0,16) : '' }));
            }}><option value="">Select your attendance record</option>{attendanceRows.map(x => <option key={x.id} value={x.id}>{x.workDate} · {x.status}</option>)}</select>
          </label>
          <label>Requested status<select value={requestForm.status} onChange={e => setRequestForm(v => ({...v,status:e.target.value}))}>{['Present','Absent','HalfDay','OnLeave','WeeklyOff','Holiday'].map(x => <option key={x}>{x}</option>)}</select></label>
          <label>Proposed punch in<input type="datetime-local" value={requestForm.punchIn} onChange={e => setRequestForm(v => ({...v,punchIn:e.target.value}))}/></label>
          <label>Proposed punch out<input type="datetime-local" value={requestForm.punchOut} onChange={e => setRequestForm(v => ({...v,punchOut:e.target.value}))}/></label>
          <label className="span-two">Reason<textarea rows={2} maxLength={1000} value={requestForm.reason} onChange={e => setRequestForm(v => ({...v,reason:e.target.value}))}/></label>
        </div>
        <button className="primary-action" disabled={busy || !requestForm.attendanceId || !requestForm.reason.trim()} onClick={() => submitCorrection.mutate()}>Submit correction request</button>
        {myRequests.isLoading ? <p>Loading your correction requests…</p> : myRequests.isError ? <p className="error-text">{apiErrorMessage(myRequests.error)}</p> : requestRows.length === 0 ? <p className="empty-state">No attendance correction requests.</p> :
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Requested</th><th>Attendance</th><th>Status</th><th>Reason</th><th>Workflow</th></tr></thead><tbody>{requestRows.map(row => <tr key={row.id}><td>{new Date(row.requestedAtUtc).toLocaleString()}</td><td>{row.attendanceId.slice(0,8)}</td><td>{row.requestedStatus}</td><td>{row.reason}</td><td>{row.status.toLowerCase()==='pending' ? <button className="table-action" disabled={busy} onClick={() => cancelRequest.mutate(row.id)}>Cancel request</button> : row.decisionNote || row.status}</td></tr>)}</tbody></table></div>}
      </section>
    </>}

    {canManagePeople && <>
      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Attendance kiosk devices</h2><p>Credential values are shown once. Store them in your kiosk secret store; the server persists only credential hashes.</p></div></div>
        <div className="form-grid"><label className="span-two">Device name<input value={deviceName} maxLength={100} onChange={e => setDeviceName(e.target.value)}/></label></div>
        <button className="primary-action" disabled={busy || !deviceName.trim()} onClick={() => enroll.mutate()}>Enroll device</button>
        {oneTimeCredential && <div className="notice"><b>One-time kiosk credential</b><p><code>{oneTimeCredential}</code></p><button className="subtle-action" onClick={() => { void navigator.clipboard?.writeText(oneTimeCredential); }}>Copy credential</button><button className="subtle-action" onClick={() => setOneTimeCredential('')}>Hide credential</button></div>}
        {devices.isLoading ? <p>Loading devices…</p> : devices.isError ? <p className="error-text">{apiErrorMessage(devices.error)}</p> : deviceRows.length === 0 ? <p className="empty-state">No attendance kiosk devices enrolled for this branch.</p> :
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Device</th><th>Device ID</th><th>Status</th><th>Last rotated</th><th>Actions</th></tr></thead><tbody>{deviceRows.map(item => <tr key={item.id}><td>{item.name}</td><td><code>{item.id}</code></td><td>{item.status}</td><td>{new Date(item.lastRotatedAtUtc).toLocaleString()}</td><td><div className="action-row"><button className="table-action" disabled={busy || item.status.toLowerCase()!=='active'} onClick={() => rotate.mutate(item.id)}>Rotate</button><button className="table-action" disabled={busy || item.status.toLowerCase()!=='active'} onClick={() => revoke.mutate(item.id)}>Revoke</button></div></td></tr>)}</tbody></table></div>}
      </section>

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Attendance location policy</h2><p>Optionally require a location fix within a branch geofence. Coordinates and accuracy are enforced by the API.</p></div><span className="status-pill">{locationForm.isEnabled ? 'Location required' : 'Location optional'}</span></div>
        {locationPolicy.isLoading ? <p>Loading location policy…</p> : locationPolicy.isError ? <p className="error-text">{apiErrorMessage(locationPolicy.error)}</p> : <>
          <div className="form-grid">
            <label>Latitude<input type="number" min="-90" max="90" step="0.000001" value={locationForm.latitude} onChange={e => setLocationForm(v => ({...v, latitude:e.target.value}))}/></label>
            <label>Longitude<input type="number" min="-180" max="180" step="0.000001" value={locationForm.longitude} onChange={e => setLocationForm(v => ({...v, longitude:e.target.value}))}/></label>
            <label>Allowed radius (metres)<input type="number" min="10" max="5000" step="1" value={locationForm.radiusMeters} onChange={e => setLocationForm(v => ({...v, radiusMeters:e.target.value}))}/></label>
            <label>Maximum GPS accuracy (metres)<input type="number" min="1" max="1000" step="1" value={locationForm.maximumAccuracyMeters} onChange={e => setLocationForm(v => ({...v, maximumAccuracyMeters:e.target.value}))}/></label>
            <label className="span-two"><input type="checkbox" checked={locationForm.isEnabled} onChange={e => setLocationForm(v => ({...v, isEnabled:e.target.checked}))}/> Require location verification for attendance punches</label>
          </div>
          <button className="primary-action" disabled={busy || !locationForm.latitude.trim() || !locationForm.longitude.trim()} onClick={() => saveLocationPolicy.mutate()}>Save location policy</button>
        </>}
      </section>

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Manager PIN reset</h2><p>Reset a staff member's attendance PIN after verifying their identity through your normal HR procedure.</p></div></div>
        <div className="form-grid"><label>Employee<select value={resetEmployeeId} onChange={e => setResetEmployeeId(e.target.value)}><option value="">Select employee</option>{employeeRows.map(x => <option key={x.id} value={x.id}>{x.employeeCode} · {x.firstName} {x.lastName}</option>)}</select></label><label>New six-digit PIN<input type="password" inputMode="numeric" maxLength={6} value={resetPin} onChange={e => setResetPin(e.target.value.replace(/\D/g, ''))}/></label></div>
        <button className="primary-action" disabled={busy || !resetEmployeeId || resetPin.length !== 6} onClick={() => reset.mutate()}>Reset employee PIN</button>
      </section>

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>Attendance correction approval queue</h2><p>Approve or reject requests. Approval fails when the underlying attendance record changed after submission.</p></div></div>
        {managerRequests.isLoading ? <p>Loading correction queue…</p> : managerRequests.isError ? <p className="error-text">{apiErrorMessage(managerRequests.error)}</p> : correctionRows.length===0 ? <p className="empty-state">No pending correction requests.</p> :
          <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Requested status</th><th>Proposed punches</th><th>Reason</th><th>Decision note</th><th>Actions</th></tr></thead><tbody>{correctionRows.map(row => <tr key={row.id}><td>{row.firstName} {row.lastName}<small className="table-sub">{row.employeeCode}</small></td><td>{row.requestedStatus}</td><td>{row.requestedPunchInUtc ? new Date(row.requestedPunchInUtc).toLocaleString() : '—'}<small className="table-sub">{row.requestedPunchOutUtc ? new Date(row.requestedPunchOutUtc).toLocaleString() : '—'}</small></td><td>{row.reason}</td><td><input value={decisionNotes[row.id] ?? ''} onChange={e => setDecisionNotes(v => ({...v,[row.id]:e.target.value}))} placeholder="Optional note"/></td><td><div className="action-row"><button className="table-action" disabled={busy} onClick={() => decideRequest.mutate({id:row.id,approve:true})}>Approve</button><button className="table-action" disabled={busy} onClick={() => decideRequest.mutate({id:row.id,approve:false})}>Reject</button></div></td></tr>)}</tbody></table></div>}
      </section>
    </>}
  </div>;
}
