import { FormEvent, useState } from 'react';
import { apiErrorMessage, platformAdminApi } from '../../lib/api';

type PurchaseSigningKey = {
  installationId: string;
  keyId: string;
  createdAtUtc: string;
  revokedAtUtc: string | null;
  isActive: boolean;
};

function isGuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.trim());
}

export function CustomerPurchaseSigningKeyManager() {
  const [organizationId, setOrganizationId] = useState('');
  const [installationId, setInstallationId] = useState('');
  const [publicKeyPem, setPublicKeyPem] = useState('');
  const [keys, setKeys] = useState<PurchaseSigningKey[]>([]);
  const [loadedScope, setLoadedScope] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [revokingKeyId, setRevokingKeyId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const keyCollectionPath = () =>
    '/platform/commercial-billing/organizations/' +
    encodeURIComponent(organizationId.trim()) +
    '/purchase-signing-keys';

  const validateScope = () => {
    if (!isGuid(organizationId) || !isGuid(installationId)) {
      throw new Error('Enter valid Organization ID and Installation ID values.');
    }
  };

  const loadKeys = async () => {
    validateScope();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const query = new URLSearchParams({ installationId: installationId.trim() });
      const response = await platformAdminApi.get<PurchaseSigningKey[]>(
        keyCollectionPath() + '?' + query.toString(),
      );
      setKeys(response.data);
      setLoadedScope(organizationId.trim() + ':' + installationId.trim());
    } catch (reason) {
      setError(apiErrorMessage(reason));
      setKeys([]);
      setLoadedScope('');
    } finally {
      setLoading(false);
    }
  };

  const handleEnroll = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      validateScope();
      const normalizedPem = publicKeyPem.trim().replace(/\r\n/g, '\n');
      if (!normalizedPem.startsWith('-----BEGIN PUBLIC KEY-----') ||
          !normalizedPem.endsWith('-----END PUBLIC KEY-----') ||
          normalizedPem.includes('PRIVATE KEY')) {
        throw new Error('Paste a public SubjectPublicKeyInfo PEM only. Private keys are never accepted here.');
      }
      if (normalizedPem.length > 8192) {
        throw new Error('The public key PEM exceeds the 8 KB limit.');
      }

      setSubmitting(true);
      const response = await platformAdminApi.post<{
        installationId: string;
        keyId: string;
        createdAtUtc: string;
      }>(keyCollectionPath(), {
        installationId: installationId.trim(),
        publicKeyPem: normalizedPem,
      });

      setPublicKeyPem('');
      setMessage('Public key enrolled. Confirm the customer API is configured with the matching private key and new Key ID before revoking an older key.');
      await loadKeys();
      if (response.data.keyId) setMessage('Key enrolled: ' + response.data.keyId + '. Verify the customer API uses the matching private key and this Key ID before revoking an older key.');
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setSubmitting(false);
    }
  };

  const revokeKey = async (keyId: string) => {
    if (!window.confirm('Revoke this customer installation signing key? Requests signed with it will stop being accepted.')) return;
    setRevokingKeyId(keyId);
    setError('');
    setMessage('');
    try {
      validateScope();
      await platformAdminApi.post(
        keyCollectionPath() + '/' + encodeURIComponent(keyId) + '/revoke',
        { installationId: installationId.trim() },
      );
      setMessage('Signing key revoked. The customer installation must use another active enrolled key.');
      await loadKeys();
    } catch (reason) {
      setError(apiErrorMessage(reason));
    } finally {
      setRevokingKeyId('');
    }
  };

  const currentScope = organizationId.trim() + ':' + installationId.trim();
  const hasLoadedScope = Boolean(loadedScope) && loadedScope === currentScope;

  return (
    <section className="platform-key-manager">
      <div className="platform-key-heading">
        <div>
          <span className="platform-key-kicker">COMMERCIAL BILLING SECURITY</span>
          <h2>Customer signing keys</h2>
          <p>Enroll and rotate customer installation public keys used to authorize recurring subscription operations.</p>
        </div>
        <span className="platform-key-role">SystemProvisioner only</span>
      </div>

      <div className="platform-key-scope">
        <label>
          Organization ID
          <input
            value={organizationId}
            onChange={event => setOrganizationId(event.target.value)}
            placeholder="Organization GUID"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <label>
          Customer installation ID
          <input
            value={installationId}
            onChange={event => setInstallationId(event.target.value)}
            placeholder="Installation GUID"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <button type="button" className="platform-key-secondary" disabled={loading} onClick={() => void loadKeys()}>
          {loading ? 'Loading keys…' : 'Load key inventory'}
        </button>
      </div>

      {hasLoadedScope && (
        <div className="platform-key-inventory">
          <div className="platform-key-section-title">
            <div>
              <h3>Enrolled public keys</h3>
              <p>{keys.length} key{keys.length === 1 ? '' : 's'} for this installation</p>
            </div>
            <button type="button" className="platform-key-secondary" disabled={loading} onClick={() => void loadKeys()}>
              Refresh
            </button>
          </div>
          {keys.length === 0 ? (
            <p className="platform-key-empty">No customer signing keys are enrolled for this installation.</p>
          ) : (
            <div className="platform-key-list">
              {keys.map(key => (
                <article className="platform-key-item" key={key.keyId}>
                  <div className="platform-key-item-main">
                    <code>{key.keyId}</code>
                    <span>{new Date(key.createdAtUtc).toLocaleString()}</span>
                  </div>
                  <div className="platform-key-item-actions">
                    <span className={key.isActive ? 'platform-key-status is-active' : 'platform-key-status is-revoked'}>
                      {key.isActive ? 'Active' : 'Revoked'}
                    </span>
                    {key.revokedAtUtc && <small>Revoked {new Date(key.revokedAtUtc).toLocaleString()}</small>}
                    {key.isActive && (
                      <button
                        type="button"
                        className="platform-key-danger"
                        disabled={Boolean(revokingKeyId)}
                        onClick={() => void revokeKey(key.keyId)}
                      >
                        {revokingKeyId === key.keyId ? 'Revoking…' : 'Revoke key'}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      <form className="platform-key-enroll" onSubmit={handleEnroll}>
        <div>
          <h3>Enroll a public key</h3>
          <p>Generate the P-256 key pair on the customer API server. Paste only its public PEM here. Keep the private key on that server.</p>
        </div>
        <label>
          Customer public key PEM
          <textarea
            value={publicKeyPem}
            onChange={event => setPublicKeyPem(event.target.value)}
            rows={6}
            placeholder={'-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----'}
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <div className="platform-key-form-footer">
          <span>Maximum 8 KB · P-256 SubjectPublicKeyInfo format</span>
          <button type="submit" className="platform-key-primary" disabled={submitting || !publicKeyPem.trim()}>
            {submitting ? 'Enrolling key…' : 'Enroll customer key'}
          </button>
        </div>
      </form>

      {error && <p className="platform-key-error" role="alert">{error}</p>}
      {message && <p className="platform-key-message" role="status">{message}</p>}
      <p className="platform-key-safety-note">
        The provisioner stores public keys only. Never paste a customer private key, Razorpay Key Secret or provisioner credential into this screen. During rotation, enroll and verify the new key before revoking the old one.
      </p>
    </section>
  );
}
