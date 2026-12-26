export type OfflinePosScope = {
  organizationId: string;
  userId: string;
  branchId: string;
  applicationCode: 'pos';
};

export type OfflinePosOrderRequest = {
  idempotencyKey: string;
  channel: 'DineIn' | 'Takeaway' | 'Delivery';
  customerName: string | null;
  customerPhone: string | null;
  tableLabel: string | null;
  diningTableId: string | null;
  items: Array<{
    productId: string;
    variantId: string | null;
    quantity: number;
    modifierOptionIds: string[];
  }>;
};

export type OfflinePosPayload = {
  orderRequest: OfflinePosOrderRequest;
  cashAmountReceived: number;
  registerId: string | null;
  paymentIdempotencyKey: string;
  /** Local menu subtotal shown when the order was captured offline. */
  estimatedSubtotal?: number | null;
  estimatedCurrencyCode?: string | null;
  /** Latest server subtotal/currency retained when a price review is required. */
  serverSubtotal?: number | null;
  serverCurrencyCode?: string | null;
  /** Values explicitly accepted by the operator before synchronization continues. */
  acceptedServerSubtotal?: number | null;
  acceptedServerCurrencyCode?: string | null;
  stage: 'queued' | 'created' | 'confirmed' | 'completed';
  orderId: string | null;
  orderNumber: string | null;
  lastError: string | null;
};

export type OfflinePosRecordStatus = 'queued' | 'syncing' | 'needs-attention' | 'completed';

export type OfflinePosRecord = {
  id: string;
  scopeKey: string;
  status: OfflinePosRecordStatus;
  createdAtUtc: string;
  updatedAtUtc: string;
  payload: OfflinePosPayload;
};

type StoredKey = { scopeKey: string; key: CryptoKey };
type StoredRecord = {
  id: string;
  scopeKey: string;
  status: OfflinePosRecordStatus;
  createdAtUtc: string;
  updatedAtUtc: string;
  iv: ArrayBuffer;
  ciphertext: ArrayBuffer;
  leaseOwner: string | null;
  leaseUntilUtc: number | null;
};

export const OFFLINE_POS_DATABASE_NAME = 'restauranterp-offline-pos-v1';
const DATABASE_VERSION = 1;
const KEY_STORE = 'encryption-keys';
const RECORD_STORE = 'encrypted-records';
let databasePromise: Promise<IDBDatabase> | null = null;

export function offlinePosScopeKey(scope: OfflinePosScope): string {
  return [scope.organizationId, scope.userId, scope.branchId, scope.applicationCode].join(':');
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined' || !globalThis.crypto?.subtle) {
    return Promise.reject(new Error('This browser cannot securely store offline POS orders. Use an up-to-date browser with IndexedDB and Web Crypto.'));
  }
  if (databasePromise) return databasePromise;
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_POS_DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(KEY_STORE)) database.createObjectStore(KEY_STORE, { keyPath: 'scopeKey' });
      if (!database.objectStoreNames.contains(RECORD_STORE)) {
        const records = database.createObjectStore(RECORD_STORE, { keyPath: 'id' });
        records.createIndex('scopeKey', 'scopeKey', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open the offline POS database.'));
    request.onblocked = () => reject(new Error('Offline POS storage is open in another tab. Close the older tab and retry.'));
  });
  const result = opening.catch(error => {
    databasePromise = null;
    throw error;
  });
  databasePromise = result;
  return result;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Offline POS storage request failed.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Offline POS storage transaction was aborted.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Offline POS storage transaction failed.'));
  });
}

async function getOrCreateKey(scopeKey: string): Promise<CryptoKey> {
  const database = await openDatabase();
  const read = database.transaction(KEY_STORE, 'readonly');
  const current = await requestResult(read.objectStore(KEY_STORE).get(scopeKey) as IDBRequest<StoredKey | undefined>);
  await transactionDone(read);
  if (current?.key) return current.key;

  const candidate = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
  const write = database.transaction(KEY_STORE, 'readwrite');
  const store = write.objectStore(KEY_STORE);
  let selected: CryptoKey = candidate;
  await new Promise<void>((resolve, reject) => {
    const get = store.get(scopeKey) as IDBRequest<StoredKey | undefined>;
    get.onsuccess = () => {
      if (get.result?.key) {
        selected = get.result.key;
        resolve();
        return;
      }
      const add = store.add({ scopeKey, key: candidate } satisfies StoredKey);
      add.onerror = () => reject(add.error ?? new Error('Could not save the offline POS encryption key.'));
      add.onsuccess = () => { selected = candidate; resolve(); };
    };
    get.onerror = () => reject(get.error ?? new Error('Could not load the offline POS encryption key.'));
  });
  await transactionDone(write);
  return selected;
}

async function encrypt(scopeKey: string, id: string, payload: OfflinePosPayload) {
  const key = await getOrCreateKey(scopeKey);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const additionalData = new TextEncoder().encode(scopeKey + ':' + id);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData }, key, plaintext,
  );
  return { iv: iv.buffer.slice(iv.byteOffset, iv.byteOffset + iv.byteLength), ciphertext };
}

async function decrypt(record: StoredRecord): Promise<OfflinePosRecord> {
  const key = await getOrCreateKey(record.scopeKey);
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: record.iv, additionalData: new TextEncoder().encode(record.scopeKey + ':' + record.id) },
    key,
    record.ciphertext,
  );
  const payload = JSON.parse(new TextDecoder().decode(plaintext)) as OfflinePosPayload;
  return {
    id: record.id,
    scopeKey: record.scopeKey,
    status: record.status,
    createdAtUtc: record.createdAtUtc,
    updatedAtUtc: record.updatedAtUtc,
    payload,
  };
}

export class EncryptedOfflinePosOutbox {
  async enqueue(scope: OfflinePosScope, payload: OfflinePosPayload): Promise<OfflinePosRecord> {
    const scopeKey = offlinePosScopeKey(scope);
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const encrypted = await encrypt(scopeKey, id, payload);
    const record: StoredRecord = {
      id, scopeKey, status: 'queued', createdAtUtc: now, updatedAtUtc: now,
      iv: encrypted.iv, ciphertext: encrypted.ciphertext,
      leaseOwner: null, leaseUntilUtc: null,
    };
    const database = await openDatabase();
    const transaction = database.transaction(RECORD_STORE, 'readwrite');
    transaction.objectStore(RECORD_STORE).add(record);
    await transactionDone(transaction);
    return { id, scopeKey, status: 'queued', createdAtUtc: now, updatedAtUtc: now, payload };
  }

  async list(scope: OfflinePosScope): Promise<OfflinePosRecord[]> {
    const scopeKey = offlinePosScopeKey(scope);
    const database = await openDatabase();
    const transaction = database.transaction(RECORD_STORE, 'readonly');
    const rows = await requestResult(transaction.objectStore(RECORD_STORE).index('scopeKey').getAll(scopeKey) as IDBRequest<StoredRecord[]>);
    await transactionDone(transaction);
    const records = await Promise.all(rows.map(decrypt));
    return records.sort((left, right) => left.createdAtUtc.localeCompare(right.createdAtUtc));
  }

  async claimNext(scope: OfflinePosScope, owner: string, leaseMs = 120_000): Promise<OfflinePosRecord | null> {
    const scopeKey = offlinePosScopeKey(scope);
    const database = await openDatabase();
    const transaction = database.transaction(RECORD_STORE, 'readwrite');
    const store = transaction.objectStore(RECORD_STORE);
    const rows = await requestResult(store.index('scopeKey').getAll(scopeKey) as IDBRequest<StoredRecord[]>);
    const now = Date.now();
    const candidate = rows
      .filter(row => row.status === 'queued' || (row.status === 'syncing' && (row.leaseUntilUtc ?? 0) <= now))
      .sort((left, right) => left.createdAtUtc.localeCompare(right.createdAtUtc))[0];
    if (!candidate) {
      await transactionDone(transaction);
      return null;
    }
    candidate.status = 'syncing';
    candidate.leaseOwner = owner;
    candidate.leaseUntilUtc = now + leaseMs;
    candidate.updatedAtUtc = new Date(now).toISOString();
    store.put(candidate);
    await transactionDone(transaction);
    return decrypt(candidate);
  }

  async save(scope: OfflinePosScope, record: OfflinePosRecord, status: OfflinePosRecordStatus, owner: string | null = null): Promise<void> {
    const scopeKey = offlinePosScopeKey(scope);
    if (record.scopeKey !== scopeKey) throw new Error('Offline POS record scope does not match the active user and branch.');
    const encrypted = await encrypt(scopeKey, record.id, record.payload);
    const database = await openDatabase();
    const transaction = database.transaction(RECORD_STORE, 'readwrite');
    const store = transaction.objectStore(RECORD_STORE);
    const existing = await requestResult(store.get(record.id) as IDBRequest<StoredRecord | undefined>);
    if (!existing || existing.scopeKey !== scopeKey) throw new Error('Offline POS record no longer exists in this account scope.');
    if (owner && existing.leaseOwner !== owner) throw new Error('Offline POS sync lease was lost; retry safely with the same idempotency keys.');
    store.put({
      ...existing,
      status,
      updatedAtUtc: new Date().toISOString(),
      iv: encrypted.iv,
      ciphertext: encrypted.ciphertext,
      leaseOwner: status === 'syncing' && owner === existing.leaseOwner ? owner : null,
      leaseUntilUtc: status === 'syncing' && owner === existing.leaseOwner ? Date.now() + 120_000 : null,
    } satisfies StoredRecord);
    await transactionDone(transaction);
  }

  async requeue(scope: OfflinePosScope, recordId: string): Promise<void> {
    const scopeKey = offlinePosScopeKey(scope);
    const database = await openDatabase();
    const transaction = database.transaction(RECORD_STORE, 'readwrite');
    const store = transaction.objectStore(RECORD_STORE);
    const record = await requestResult(store.get(recordId) as IDBRequest<StoredRecord | undefined>);
    if (!record || record.scopeKey !== scopeKey) throw new Error('Offline POS record was not found for this account.');
    if (record.status !== 'needs-attention') return;
    record.status = 'queued';
    record.leaseOwner = null;
    record.leaseUntilUtc = null;
    record.updatedAtUtc = new Date().toISOString();
    store.put(record);
    await transactionDone(transaction);
  }

  async remove(scope: OfflinePosScope, recordId: string): Promise<void> {
    const scopeKey = offlinePosScopeKey(scope);
    const database = await openDatabase();
    const transaction = database.transaction(RECORD_STORE, 'readwrite');
    const store = transaction.objectStore(RECORD_STORE);
    const record = await requestResult(store.get(recordId) as IDBRequest<StoredRecord | undefined>);
    if (!record || record.scopeKey !== scopeKey) return;
    if (record.status !== 'completed') throw new Error('Only completed offline orders can be removed.');
    store.delete(recordId);
    await transactionDone(transaction);
  }
}
