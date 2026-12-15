import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiErrorMessage } from '../../../lib/api';
import { tokenDisplayService } from '../services/token-display-api';

type Props = { branchId: string };

export function TokenDisplayDevicePanel({ branchId }: Props) {
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [oneTimeCredential, setOneTimeCredential] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const devices = useQuery({
    queryKey: ['token-display', 'devices', branchId],
    queryFn: () => tokenDisplayService.listDevices(branchId),
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['token-display', 'devices', branchId] });
  const provision = useMutation({
    mutationFn: () => tokenDisplayService.provisionDevice(branchId, name.trim()),
    onSuccess: result => {
      setOneTimeCredential(result.credential);
      setName('');
      setMessage('Device created. Copy this credential now; it will not be shown again.');
      void refresh();
    },
  });
  const rotate = useMutation({
    mutationFn: (deviceId: string) => tokenDisplayService.rotateDeviceCredential(branchId, deviceId),
    onSuccess: result => {
      setOneTimeCredential(result.credential);
      setMessage('Credential rotated. The previous credential is no longer valid.');
      void refresh();
    },
  });
  const revoke = useMutation({
    mutationFn: (deviceId: string) => tokenDisplayService.revokeDevice(branchId, deviceId),
    onSuccess: () => {
      setOneTimeCredential(null);
      setMessage('Device access revoked.');
      void refresh();
    },
  });

  const error = provision.error ?? rotate.error ?? revoke.error ?? devices.error;

  return (
    <section className="token-device-panel" aria-labelledby="token-device-heading">
      <div className="token-device-heading">
        <div>
          <span>BRANCH MANAGER</span>
          <h2 id="token-device-heading">Display devices</h2>
          <p>Provision and control unattended order screens for this branch.</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={devices.isFetching}>
          {devices.isFetching ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <form
        className="token-device-create"
        onSubmit={event => {
          event.preventDefault();
          setMessage(null);
          setOneTimeCredential(null);
          provision.mutate();
        }}
      >
        <label htmlFor="token-device-name">New device name</label>
        <div>
          <input
            id="token-device-name"
            value={name}
            onChange={event => setName(event.target.value)}
            maxLength={100}
            minLength={1}
            placeholder="Front entrance display"
            required
          />
          <button type="submit" disabled={!name.trim() || provision.isPending}>
            {provision.isPending ? 'Creating…' : 'Add device'}
          </button>
        </div>
      </form>

      {oneTimeCredential && (
        <div className="token-device-secret" role="status">
          <strong>One-time device credential</strong>
          <code>{oneTimeCredential}</code>
          <p>Transfer this value to the kiosk through a secure channel. Do not place it in a URL, screenshot or support ticket.</p>
          <button
            type="button"
            onClick={() => void navigator.clipboard?.writeText(oneTimeCredential)}
          >
            Copy credential
          </button>
          <button type="button" onClick={() => setOneTimeCredential(null)}>Hide</button>
        </div>
      )}

      {message && <p className="token-device-message" role="status">{message}</p>}
      {error && <p className="token-device-error" role="alert">{apiErrorMessage(error)}</p>}
      {devices.isLoading ? (
        <p>Loading devices…</p>
      ) : devices.data?.devices.length ? (
        <ul className="token-device-list">
          {devices.data.devices.map(device => (
            <li key={device.id}>
              <div>
                <strong>{device.name}</strong>
                <span>{!device.isActive ? 'Revoked' : new Date(device.credentialExpiresAtUtc) <= new Date() ? 'Expired' : 'Active'} · Created {new Date(device.createdAtUtc).toLocaleString()}</span>
                <small>Last seen: {device.lastSeenAtUtc ? new Date(device.lastSeenAtUtc).toLocaleString() : 'Never connected'}</small>
                <small>Last rotated: {new Date(device.lastRotatedAtUtc).toLocaleString()} · Expires: {new Date(device.credentialExpiresAtUtc).toLocaleString()}</small>
                {device.isActive && new Date(device.credentialExpiresAtUtc) <= new Date() && <strong className="token-device-error">Credential expired — rotate to restore kiosk access.</strong>}
              </div>
              {device.isActive && (
                <div className="token-device-actions">
                  <button
                    type="button"
                    disabled={rotate.isPending || revoke.isPending}
                    onClick={() => {
                      setMessage(null);
                      setOneTimeCredential(null);
                      rotate.mutate(device.id);
                    }}
                  >
                    Rotate key
                  </button>
                  <button
                    type="button"
                    disabled={rotate.isPending || revoke.isPending}
                    onClick={() => {
                      if (window.confirm('Revoke this device? Its current credential will stop working immediately.')) {
                        setMessage(null);
                        revoke.mutate(device.id);
                      }
                    }}
                  >
                    Revoke
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>No display devices have been provisioned for this branch.</p>
      )}
      <small>Device administration requires the Token Display Branch Manager role. The API enforces this permission even if the panel is visible.</small>
    </section>
  );
}
