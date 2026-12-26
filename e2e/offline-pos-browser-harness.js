import { EncryptedOfflinePosOutbox, OFFLINE_POS_DATABASE_NAME } from '../src/shared/services/offline-pos-outbox.ts';
import { synchronizeOfflinePosOrder } from '../src/shared/services/offline-pos-sync.ts';

const outbox = new EncryptedOfflinePosOutbox();

async function readJson(response) {
  const body = await response.text();
  if (!response.ok) {
    const error = new Error(body || 'Acceptance API returned HTTP ' + response.status);
    error.status = response.status;
    throw error;
  }
  return body ? JSON.parse(body) : null;
}

const api = {
  createOrder: async (branchId, request) => readJson(await fetch('/__acceptance/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ branchId, request }),
  })),
  getOrder: async orderId => readJson(await fetch('/__acceptance/orders/' + encodeURIComponent(orderId))),
  confirmOrder: async orderId => readJson(await fetch('/__acceptance/orders/' + encodeURIComponent(orderId) + '/confirm', {
    method: 'POST',
  })),
  recordCash: async (orderId, request) => readJson(await fetch('/__acceptance/orders/' + encodeURIComponent(orderId) + '/cash', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  })),
};

async function rawRecord(recordId, scopeKey) {
  const database = await new Promise((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_POS_DATABASE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open offline POS database.'));
  });
  try {
    const transaction = database.transaction(['encrypted-records', 'encryption-keys'], 'readonly');
    const recordRequest = transaction.objectStore('encrypted-records').get(recordId);
    const keyRequest = transaction.objectStore('encryption-keys').get(scopeKey);
    const [record, storedKey] = await Promise.all([
      new Promise((resolve, reject) => {
        recordRequest.onsuccess = () => resolve(recordRequest.result);
        recordRequest.onerror = () => reject(recordRequest.error);
      }),
      new Promise((resolve, reject) => {
        keyRequest.onsuccess = () => resolve(keyRequest.result);
        keyRequest.onerror = () => reject(keyRequest.error);
      }),
    ]);
    await new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    if (!record) return null;
    return {
      scopeKey: record.scopeKey,
      status: record.status,
      ivLength: new Uint8Array(record.iv).length,
      ciphertextText: new TextDecoder().decode(record.ciphertext),
      keyExtractable: storedKey?.key?.extractable ?? null,
    };
  } finally {
    database.close();
  }
}

window.offlinePosAcceptance = Object.freeze({
  ready: true,
  enqueue: (scope, payload) => outbox.enqueue(scope, payload),
  list: scope => outbox.list(scope),
  claimNext: (scope, owner, leaseMs) => outbox.claimNext(scope, owner, leaseMs),
  synchronize: (scope, record, owner) =>
    synchronizeOfflinePosOrder(scope, record, outbox, api, owner),
  rawRecord,
});

document.getElementById('readiness').textContent = 'ready';
