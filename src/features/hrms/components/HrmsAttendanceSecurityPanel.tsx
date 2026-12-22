import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { hrmsAdminService, hrmsAttendanceSecurityService, hrmsService } from '../services/hrms-api';

type Device = {
  id: string; name: string; status: string; createdAtUtc: string;
  lastRotatedAtUtc?: string | null; revokedAtUtc?: string | null;
};
type Employee = { id: string; employeeCode: string; firstName: string; lastName: string };
type DeviceCredential = { id: string; credential: string; credentialShownOnce: true };
type LocationPolicy = {
  configured?: boolean; isEnabled: boolean; latitude?: number; longitude?: number;
  radiusMeters?: number; maximumAccuracyMeters?: number;
};

export function HrmsAttendanceSecurityPanel({ branchId }: { branchId: string }) {
  const qc = useQueryClient();
  const [deviceName, setDeviceName] = useState('');
  const [deviceId, setDeviceId] = useState('');
  const [credential, setCredential] = useState<DeviceCredential | null>(null);
  const [employeeId, setEmployeeId] = useState('');
  const [resetPin, setResetPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [verifyPin, setVerifyPin] = useState('');
  const [challenge, setChallenge] = useState<{ id: string; token: string; expiresAtUtc: string; deviceId: string } | null>(null);
  const [message, setMessage] = useState('');

  const access = useQuery({
    queryKey: ['hrms', 'access', branchId],
    queryFn: () => hrmsService.access(branchId),
    retry: false,
  });
  const canManagePeople = (access.data as { canManagePeople?: boolean } | undefined)?.canManagePeople === true;

  const devices = useQuery({
    queryKey: ['hrms', 'attendance-devices', branchId],
    queryFn: () => hrmsAdminService.attendanceDevices(branchId),
    enabled: canManagePeople,
  });
  const employees = useQuery({
    queryKey: ['hrms', 'employees', branchId],
    queryFn: () => hrmsService.employees(branchId),
    enabled: canManagePeople,
  });
  const location = useQuery({
    queryKey: ['hrms', 'attendance-location-policy', branchId],
    queryFn: () => hrmsAdminService.attendanceLocationPolicy(branchId),
    enabled: canManagePeople,
  });

  const [policy, setPolicy] = useState({
    latitude: '0', longitude: '0', radiusMeters: '150',
    maximumAccuracyMeters: '75', isEnabled: false,
  });

  useEffect(() => {
    const value = location.data as LocationPolicy | undefined;
    if (!value) return;
    setPolicy({
      latitude: String(value.latitude ?? 0),
      longitude: String(value.longitude ?? 0),
      radiusMeters: String(value.radiusMeters ?? 150),
      maximumAccuracyMeters: String(value.maximumAccuracyMeters ?? 75),
      isEnabled: Boolean(value.isEnabled),
    });
  }, [location.data]);

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance-devices', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'attendance-location-policy', branchId] }),
      qc.invalidateQueries({ queryKey: ['hrms', 'employees', branchId] }),
    ]);
  };

  const enroll = useMutation({
    mutationFn: () => hrmsAdminService.enrollAttendanceDevice(branchId, deviceName.trim()),
    onSuccess: async (result: DeviceCredential) => {
      setCredential(result);
      setDeviceName('');
      setMessage('Device enrolled. Copy its credential now; the server will not show it again.');
      await refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const rotate = useMutation({
    mutationFn: (id: string) => hrmsAdminService.rotateAttendanceDevice(branchId, id),
    onSuccess: (result: DeviceCredential) => {
      setCredential(result);
      setMessage('Device credential rotated. Copy the new credential and update the kiosk.');
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => hrmsAdminService.revokeAttendanceDevice(branchId, id),
    onSuccess: async () => {
      setCredential(null);
      setMessage('Attendance device revoked.');
      await refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const reset = useMutation({
    mutationFn: () => hrmsAdminService.resetEmployeeAttendancePin(branchId, employeeId, resetPin),
    onSuccess: async () => {
      setResetPin('');
      setMessage('Employee attendance PIN was reset. Share it through your approved secure channel.');
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const setPin = useMutation({
    mutationFn: () => hrmsAttendanceSecurityService.setAttendancePin(branchId, newPin, currentPin || undefined),
    onSuccess: () => {
      setNewPin('');
      setCurrentPin('');
      setMessage('Your attendance PIN was changed.');
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const verify = useMutation({
    mutationFn: () => hrmsAttendanceSecurityService.verifyAttendancePin(branchId, verifyPin),
    onSuccess: result => setMessage(result.verified ? 'Attendance PIN verified.' : 'PIN verification failed.'),
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const issueChallenge = useMutation({
    mutationFn: () => {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceId.trim()))
        throw new Error('Enter the valid kiosk device ID shown by your HR manager.');
      return hrmsAttendanceSecurityService.createQrChallenge(branchId, deviceId.trim());
    },
    onSuccess: (result: { id: string; token: string; expiresAtUtc: string; deviceId: string }) => {
      setChallenge(result);
      setMessage('A one-time attendance challenge was issued. It expires in 60 seconds.');
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });
  const savePolicy = useMutation({
    mutationFn: () => {
      const values = [policy.latitude, policy.longitude, policy.radiusMeters, policy.maximumAccuracyMeters].map(Number);
      if (values.some(value => !Number.isFinite(value)) || values[2] < 25 || values[2] > 1000 || values[3] < 5 || values[3] > 500)
        throw new Error('Enter valid coordinates, a geofence radius from 25–1000 metres and an accuracy limit from 5–500 metres.');
      if (values[0] < -90 || values[0] > 90 || values[1] < -180 || values[1] > 180)
        throw new Error('Latitude or longitude is outside its valid range.');
      return hrmsAdminService.saveAttendanceLocationPolicy(branchId, {
        latitude: values[0], longitude: values[1], radiusMeters: values[2],
        maximumAccuracyMeters: values[3], isEnabled: policy.isEnabled,
      });
    },
    onSuccess: async () => {
      setMessage('Attendance location policy saved.');
      await qc.invalidateQueries({ queryKey: ['hrms', 'attendance-location-policy', branchId] });
      await qc.invalidateQueries({ queryKey: ['hrms', 'attendance-location-requirement', branchId] });
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const deviceRows = (devices.data ?? []) as Device[];
  const employeeRows = (employees.data ?? []) as Employee[];

  return (
    <div className="hrms-attendance-security">
      {message && <p className="notice" role="status">{message}</p>}

      {canManagePeople && <>
        <section className="feature-panel">
          <div className="feature-panel-heading"><div><h2>Kiosk and attendance devices</h2><p>Credentials are generated by the server, stored as hashes and displayed only once.</p></div></div>
          <div className="hrms-inline-form">
            <label>New device name<input value={deviceName} maxLength={100} onChange={event => setDeviceName(event.target.value)} placeholder="Front counter kiosk" /></label>
            <button className="primary-action" disabled={enroll.isPending || !deviceName.trim()} onClick={() => enroll.mutate()}>Enroll device</button>
          </div>
          {credential && <div className="hrms-secret-panel">
            <strong>One-time device credential</strong><code>{credential.credential}</code>
            <button className="subtle-action" onClick={() => navigator.clipboard?.writeText(credential.credential).then(() => setMessage('Credential copied.'))}>Copy credential</button>
            <small>Store this secret in the kiosk's protected device storage. It cannot be retrieved later.</small>
          </div>}
          {devices.isLoading ? <p>Loading devices…</p> : devices.isError ? <p className="error-text">{apiErrorMessage(devices.error)}</p> :
            deviceRows.length === 0 ? <p className="empty-state">No attendance devices enrolled for this branch.</p> :
              <div className="table-wrap"><table className="data-table"><thead><tr><th>Device</th><th>Status</th><th>Last rotation</th><th>Actions</th></tr></thead><tbody>
                {deviceRows.map(device => <tr key={device.id}><td>{device.name}</td><td>{device.status}</td><td>{device.lastRotatedAtUtc ? new Date(device.lastRotatedAtUtc).toLocaleString() : '—'}</td><td>
                  {device.status.toLowerCase() === 'active' ? <div className="action-row">
                    <button className="table-action" disabled={rotate.isPending} onClick={() => rotate.mutate(device.id)}>Rotate</button>
                    <button className="table-action" disabled={revoke.isPending} onClick={() => {
                      if (window.confirm('Revoke this kiosk credential? The device will stop authenticating immediately.')) revoke.mutate(device.id);
                    }}>Revoke</button>
                  </div> : '—'}
                </td></tr>)}
              </tbody></table></div>}
        </section>
      </>}

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>My attendance PIN</h2><p>PINs are verified and hashed by the Backend; never store them in this browser.</p></div></div>
        <div className="form-grid">
          <label>Current PIN (required when changing an existing PIN)<input type="password" inputMode="numeric" autoComplete="current-password" maxLength={6} value={currentPin} onChange={event => setCurrentPin(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
          <label>New six-digit PIN<input type="password" inputMode="numeric" autoComplete="new-password" maxLength={6} value={newPin} onChange={event => setNewPin(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
        </div>
        <div className="action-row"><button className="primary-action" disabled={setPin.isPending || newPin.length !== 6} onClick={() => setPin.mutate()}>Set or change my PIN</button></div>
        <div className="hrms-inline-form">
          <label>Verify PIN<input type="password" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={verifyPin} onChange={event => setVerifyPin(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
          <button className="subtle-action" disabled={verify.isPending || verifyPin.length !== 6} onClick={() => verify.mutate()}>Verify PIN</button>
        </div>
      </section>

      <section className="feature-panel">
        <div className="feature-panel-heading"><div><h2>My one-time kiosk challenge</h2><p>Issue a 60-second challenge for a registered kiosk. The kiosk redeems it once using its device credential.</p></div></div>
        <label className="hrms-decision-note">Kiosk device ID<input value={deviceId} onChange={event => { setDeviceId(event.target.value); setChallenge(null); }} placeholder="Paste the device ID displayed by your HR manager" /></label>
        <button className="primary-action" disabled={issueChallenge.isPending || !deviceId.trim()} onClick={() => issueChallenge.mutate()}>Issue one-time challenge</button>
        {challenge && <div className="hrms-secret-panel">
          <strong>One-time attendance token</strong><code>{challenge.token}</code>
          <small>Expires {new Date(challenge.expiresAtUtc).toLocaleTimeString()} · Device {challenge.deviceId}</small>
          <button className="subtle-action" onClick={() => navigator.clipboard?.writeText(challenge.token).then(() => setMessage('Challenge copied.'))}>Copy one-time token</button>
          <small>This screen currently displays the token as protected text; it does not generate a QR image.</small>
        </div>}
      </section>

      {canManagePeople && <>
        <section className="feature-panel">
          <div className="feature-panel-heading"><div><h2>Employee attendance PIN reset</h2><p>The server hashes the replacement PIN and enforces its lockout policy.</p></div></div>
          <div className="form-grid">
            <label>Employee<select value={employeeId} onChange={event => setEmployeeId(event.target.value)}><option value="">Select employee</option>{employeeRows.map(employee => <option key={employee.id} value={employee.id}>{employee.employeeCode} · {employee.firstName} {employee.lastName}</option>)}</select></label>
            <label>Temporary six-digit PIN<input type="password" inputMode="numeric" maxLength={6} value={resetPin} onChange={event => setResetPin(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
          </div>
          <button className="subtle-action" disabled={!employeeId || resetPin.length !== 6 || reset.isPending} onClick={() => reset.mutate()}>Reset employee PIN</button>
        </section>

        <section className="feature-panel">
          <div className="feature-panel-heading"><div><h2>Attendance geofence</h2><p>When enabled, the HRMS Web attendance page requests fresh GPS evidence for employee punches.</p></div></div>
          {location.isError && <p className="error-text">{apiErrorMessage(location.error)}</p>}
          <div className="form-grid">
            <label>Latitude<input type="number" step="0.000001" value={policy.latitude} onChange={event => setPolicy(value => ({ ...value, latitude: event.target.value }))} /></label>
            <label>Longitude<input type="number" step="0.000001" value={policy.longitude} onChange={event => setPolicy(value => ({ ...value, longitude: event.target.value }))} /></label>
            <label>Allowed radius (metres)<input type="number" min={25} max={1000} value={policy.radiusMeters} onChange={event => setPolicy(value => ({ ...value, radiusMeters: event.target.value }))} /></label>
            <label>Maximum GPS accuracy (metres)<input type="number" min={5} max={500} value={policy.maximumAccuracyMeters} onChange={event => setPolicy(value => ({ ...value, maximumAccuracyMeters: event.target.value }))} /></label>
          </div>
          <label className="hrms-check-row"><input type="checkbox" checked={policy.isEnabled} onChange={event => setPolicy(value => ({ ...value, isEnabled: event.target.checked }))} /> Require GPS location for attendance punches</label>
          <button className="primary-action" disabled={savePolicy.isPending || location.isLoading} onClick={() => savePolicy.mutate()}>Save location policy</button>
        </section>
      </>}
    </div>
  );
}
