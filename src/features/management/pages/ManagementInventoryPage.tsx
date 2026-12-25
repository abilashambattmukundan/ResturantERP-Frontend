import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RefreshCw, Search, Boxes, ClipboardCheck, Trash2, X } from 'lucide-react';
import { ManagementInventoryHistory } from '../components/ManagementInventoryHistory';
import { getManagementCalendarDate } from '../utils/management-calendar-date';
import { apiErrorMessage } from '../../../lib/api';
import { getBranches, type BranchChoice } from '../../../lib/identity';
import {
  managementOperationsService,
  type ManagementInventoryBatch,
  type ManagementInventoryItem,
  type ManagementStockCountRequest,
  type ManagementWasteRequest,
} from '../services/management-api';

const PAGE_SIZE = 25;
const BATCH_PAGE_SIZE = 100;

type ActionMode = 'count' | 'waste' | null;

function formatQuantity(value: number, unit: string): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(value) + ' ' + unit;
}

function newRequestKey(prefix: string): string {
  return prefix + crypto.randomUUID();
}

function localToday(timeZoneId?: string): string {
  return getManagementCalendarDate(timeZoneId);
}

function batchLabel(batch: ManagementInventoryBatch): string {
  return batch.status.toUpperCase() + ' · ' + batch.productName + ' · ' + batch.batchNumber + ' · ' +
    formatQuantity(batch.availableQuantity, batch.unitCode) + ' available';
}

export function ManagementInventoryPage() {
  const queryClient = useQueryClient();
  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [actionMode, setActionMode] = useState<ActionMode>(null);
  const [batchPage, setBatchPage] = useState(1);
  const [countedOn, setCountedOn] = useState(localToday());
  const [countNotes, setCountNotes] = useState('');
  const [countedQuantities, setCountedQuantities] = useState<Record<string, string>>({});
  const [wasteBatchId, setWasteBatchId] = useState('');
  const [wasteQuantity, setWasteQuantity] = useState('');
  const [wasteCategory, setWasteCategory] = useState<ManagementWasteRequest['category']>('Spoilage');
  const [wasteReason, setWasteReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [countIdempotencyKey, setCountIdempotencyKey] = useState(() => newRequestKey('mgmt-stock-count-'));
  const [wasteIdempotencyKey, setWasteIdempotencyKey] = useState(() => newRequestKey('mgmt-waste-'));

  const branches = useQuery<BranchChoice[]>({
    queryKey: ['management', 'operational-branches'],
    queryFn: getBranches,
    staleTime: 30_000,
  });
  const selectedBranch = branches.data?.find(branch => branch.id === branchId);

  const inventory = useQuery({
    queryKey: ['management', 'inventory', branchId, search, page],
    queryFn: () => managementOperationsService.inventory({
      ...(branchId ? { branchId } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
      page,
      pageSize: PAGE_SIZE,
    }),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const batchOptions = useQuery({
    queryKey: ['management', 'inventory-batches', branchId, search, batchPage],
    queryFn: () => managementOperationsService.inventoryBatches(branchId, {
      ...(search.trim() ? { search: search.trim() } : {}),
      page: batchPage,
      pageSize: BATCH_PAGE_SIZE,
    }),
    enabled: Boolean(branchId && actionMode),
    staleTime: 10_000,
  });

  const items = inventory.data?.items ?? [];
  const batches = batchOptions.data?.items ?? [];
  const wasteEligibleBatches = batches.filter(batch => batch.availableQuantity > 0);
  const enteredCounts = Object.entries(countedQuantities)
    .filter(([, value]) => value.trim() !== '');
  const countLines = enteredCounts.flatMap(([batchId, value]) => {
    const quantity = Number(value);
    return Number.isFinite(quantity) && quantity >= 0 && quantity <= 100_000_000
      ? [{ batchId, countedQuantity: quantity }]
      : [];
  });
  const invalidCountInput = enteredCounts.some(([, value]) =>
    !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100_000_000) ||
    enteredCounts.length > 500;
  const refresh = () => {
    void Promise.all([
      branches.refetch(),
      inventory.refetch(),
      ...(branchId && actionMode ? [batchOptions.refetch()] : []),
    ]);
  };

  const invalidateInventory = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['management', 'inventory', branchId] }),
      queryClient.invalidateQueries({ queryKey: ['management', 'inventory-batches', branchId] }),
      queryClient.invalidateQueries({ queryKey: ['management', 'inventory-history'] }),
    ]);
  };

  const stockCountMutation = useMutation({
    mutationFn: (body: ManagementStockCountRequest) =>
      managementOperationsService.createStockCount(branchId, body),
    onSuccess: async response => {
      setActionError('');
      setActionMessage('Stock count ' + response.countNumber + ' posted. ' +
        response.items.length + ' batch line(s) recorded.');
      setCountedQuantities({});
      setCountNotes('');
      setCountIdempotencyKey(newRequestKey('mgmt-stock-count-'));
      setActionMode(null);
      await invalidateInventory();
    },
    onError: error => setActionError(apiErrorMessage(error)),
  });

  const wasteMutation = useMutation({
    mutationFn: (body: ManagementWasteRequest) =>
      managementOperationsService.createWasteRecord(branchId, body),
    onSuccess: async response => {
      setActionError('');
      setActionMessage('Waste record ' + response.wasteNumber + ' posted.');
      setWasteBatchId('');
      setWasteQuantity('');
      setWasteReason('');
      setWasteIdempotencyKey(newRequestKey('mgmt-waste-'));
      setActionMode(null);
      await invalidateInventory();
    },
    onError: error => setActionError(apiErrorMessage(error)),
  });

  function openAction(mode: Exclude<ActionMode, null>) {
    setActionError('');
    setActionMessage('');
    setActionMode(current => current === mode ? null : mode);
    setBatchPage(1);
  }

  function submitStockCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!branchId || !countedOn || countLines.length === 0 || invalidCountInput || stockCountMutation.isPending) return;
    const body: ManagementStockCountRequest = {
      idempotencyKey: countIdempotencyKey,
      countedOn,
      notes: countNotes.trim() || null,
      items: countLines,
    };
    stockCountMutation.mutate(body);
  }

  function submitWaste(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const quantity = Number(wasteQuantity);
    if (!branchId || !wasteBatchId || !wasteReason.trim() ||
      !Number.isFinite(quantity) || quantity <= 0 || quantity > 100_000_000 ||
      wasteMutation.isPending) return;
    const body: ManagementWasteRequest = {
      idempotencyKey: wasteIdempotencyKey,
      category: wasteCategory,
      reason: wasteReason.trim(),
      items: [{ batchId: wasteBatchId, quantity }],
    };
    wasteMutation.mutate(body);
  }

  const wasteBatch = wasteEligibleBatches.find(batch => batch.batchId === wasteBatchId);
  const wasteQuantityValid = Boolean(wasteBatch && Number.isFinite(Number(wasteQuantity)) &&
    Number(wasteQuantity) > 0 && Number(wasteQuantity) <= wasteBatch.availableQuantity);

  return (
    <div className="feature-page management-operations-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />ORGANIZATION SUPPLY CHAIN</div>
          <h1>Inventory</h1>
          <p>View stock across Management-enabled branches and post controlled physical counts or waste records.</p>
        </div>
        <button className="subtle-action" type="button" onClick={refresh} disabled={inventory.isFetching}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh
        </button>
      </div>

      <section className="feature-panel">
        <div className="management-operations-filters">
          <label>
            Branch
            <select value={branchId} onChange={event => {
              const nextBranchId = event.target.value;
              const nextBranch = branches.data?.find(branch => branch.id === nextBranchId);
              setBranchId(nextBranchId);
              setPage(1);
              setActionMode(null);
              setBatchPage(1);
              setCountedOn(localToday(nextBranch?.timeZoneId));
              setCountNotes('');
              setCountedQuantities({});
              setWasteBatchId('');
              setWasteQuantity('');
              setWasteCategory('Spoilage');
              setWasteReason('');
              setActionError('');
              setActionMessage('');
              setCountIdempotencyKey(newRequestKey('mgmt-stock-count-'));
              setWasteIdempotencyKey(newRequestKey('mgmt-waste-'));
            }}>
              <option value="">All Management-enabled branches</option>
              {(branches.data ?? []).map(branch => (
                <option key={branch.id} value={branch.id}>{branch.name} · {branch.code ?? branch.id.slice(0, 8)}</option>
              ))}
            </select>
          </label>
          <label className="management-operations-search">
            Search product or branch
            <span className="input-with-icon">
              <Search size={15} aria-hidden="true" />
              <input value={search} maxLength={100} type="search"
                onChange={event => {
                  setSearch(event.target.value);
                  setPage(1);
                  setBatchPage(1);
                }}
                placeholder="Product name, SKU or branch" />
            </span>
          </label>
        </div>

        {branches.isError && <div className="error-state" role="alert">{apiErrorMessage(branches.error)}</div>}
        {inventory.isLoading ? (
          <div className="empty-state" role="status">Loading organization inventory…</div>
        ) : inventory.isError ? (
          <div className="error-state" role="alert">{apiErrorMessage(inventory.error)}</div>
        ) : items.length === 0 ? (
          <div className="management-operations-empty">
            <Boxes size={24} aria-hidden="true" />
            <strong>No stock records found</strong>
            <span>No inventory batches match the selected branch and search.</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table management-operations-table">
              <thead>
                <tr>
                  <th>Branch</th><th>Product</th><th>On hand</th><th>Available</th>
                  <th>Quarantined</th><th>Expired</th><th>Batches</th><th>Expiring ≤30d</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item: ManagementInventoryItem) => (
                  <tr key={item.branchId + ':' + item.productId + ':' + (item.variantId ?? 'base') + ':' + item.unitId}>
                    <td><b>{item.branchName}</b><small className="table-secondary">{item.branchCode}</small></td>
                    <td>
                      <b>{item.productName}</b>
                      <small className="table-secondary">{item.productSku} · {item.unitName} ({item.unitCode})</small>
                      <small className="table-secondary">{item.productStatus}</small>
                    </td>
                    <td>{formatQuantity(item.onHandQuantity, item.unitCode)}</td>
                    <td><span className="management-stock-available">{formatQuantity(item.availableQuantity, item.unitCode)}</span></td>
                    <td>{formatQuantity(item.quarantinedQuantity, item.unitCode)}</td>
                    <td>{formatQuantity(item.expiredQuantity, item.unitCode)}</td>
                    <td>{item.batchCount}</td>
                    <td>{item.expiringWithin30DaysBatchCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="management-operations-pagination">
          <span>{inventory.data ? inventory.data.totalCount.toLocaleString() + ' stock summaries' : ' '}</span>
          <div>
            <button className="subtle-action" type="button" disabled={page <= 1 || inventory.isFetching}
              onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button>
            <span>Page {inventory.data?.page ?? page} of {Math.max(1, inventory.data?.totalPages ?? 1)}</span>
            <button className="subtle-action" type="button"
              disabled={!inventory.data || page >= inventory.data.totalPages || inventory.isFetching}
              onClick={() => setPage(value => value + 1)}>Next</button>
          </div>
        </div>
      </section>

      {actionMessage && <p className="management-action-success" role="status">{actionMessage}</p>}

      <section className="management-inventory-actions feature-panel">
        <div className="feature-panel-heading">
          <div>
            <h2>Inventory controls</h2>
            <p>Post physical counts and reason-coded write-offs for one selected Management-enabled branch.</p>
          </div>
          <span className="status-pill">OrganizationAdmin</span>
        </div>
        {!branchId ? (
          <div className="notice">Select one branch above to enable inventory controls. Actions cannot be posted across multiple branches at once.</div>
        ) : (
          <div className="management-inventory-action-buttons">
            <button className="subtle-action" type="button" onClick={() => openAction('count')}
              aria-expanded={actionMode === 'count'}>
              <ClipboardCheck size={16} aria-hidden="true" /> Physical stock count
            </button>
            <button className="subtle-action" type="button" onClick={() => openAction('waste')}
              aria-expanded={actionMode === 'waste'}>
              <Trash2 size={16} aria-hidden="true" /> Record waste
            </button>
            {actionMode && (
              <button className="icon-action" type="button" aria-label="Close inventory action"
                onClick={() => { setActionMode(null); setActionError(''); }}>
                <X size={16} />
              </button>
            )}
          </div>
        )}

        {actionError && <div className="error-state" role="alert">{actionError}</div>}

        {actionMode === 'count' && branchId && (
          <form className="management-action-form" onSubmit={submitStockCount}>
            <div className="feature-panel-heading">
              <div><h3>Post physical stock count</h3>
                <p>Enter only the batches physically counted. The server snapshots the current ledger quantity and posts the variance atomically.</p>
              </div>
            </div>
            <div className="management-action-form-grid">
              <label>Counted on
                <input type="date" value={countedOn} max={localToday(selectedBranch?.timeZoneId)}
                  onChange={event => {
                    setCountedOn(event.target.value);
                    setCountIdempotencyKey(newRequestKey('mgmt-stock-count-'));
                  }} required />
              </label>
              <label>Notes
                <input value={countNotes} maxLength={1000}
                  onChange={event => {
                    setCountNotes(event.target.value);
                    setCountIdempotencyKey(newRequestKey('mgmt-stock-count-'));
                  }}
                  placeholder="Optional count reference or notes" />
              </label>
            </div>
            {batchOptions.isLoading ? (
              <div className="empty-state">Loading branch batches…</div>
            ) : batchOptions.isError ? (
              <div className="error-state">{apiErrorMessage(batchOptions.error)}</div>
            ) : batches.length === 0 ? (
              <div className="empty-state">No batches match this branch and search.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table management-operations-table">
                  <thead><tr><th>Batch / product</th><th>Status</th><th>Expiry</th><th>System quantity</th><th>Physical quantity</th></tr></thead>
                  <tbody>
                    {batches.map(batch => (
                      <tr key={batch.batchId}>
                        <td><b>{batch.batchNumber}</b><small className="table-secondary">{batch.productName} · {batch.productSku}</small></td>
                        <td>{batch.status}</td>
                        <td>{batch.expiresOn ?? '—'}</td>
                        <td>{formatQuantity(batch.onHandQuantity, batch.unitCode)}</td>
                        <td>
                          <input className="management-count-input" type="number" min="0" max="100000000"
                            step="0.000001" inputMode="decimal"
                            aria-label={'Physical count for ' + batch.batchNumber}
                            value={countedQuantities[batch.batchId] ?? ''}
                            onChange={event => {
                              setCountedQuantities(current => ({
                                ...current, [batch.batchId]: event.target.value,
                              }));
                              setCountIdempotencyKey(newRequestKey('mgmt-stock-count-'));
                            }}
                            placeholder="Not counted" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {invalidCountInput && <p className="error-text" role="alert">Each physical quantity must be between zero and 100,000,000. One stock count can include up to 500 batch lines.</p>}
            <div className="management-operations-pagination">
              <span>{batchOptions.data ? batchOptions.data.totalCount.toLocaleString() + ' batches' : ' '}</span>
              <div>
                <button className="subtle-action" type="button" disabled={batchPage <= 1 || batchOptions.isFetching}
                  onClick={() => setBatchPage(value => Math.max(1, value - 1))}>Previous batches</button>
                <span>Page {batchOptions.data?.page ?? batchPage} of {Math.max(1, batchOptions.data?.totalPages ?? 1)}</span>
                <button className="subtle-action" type="button"
                  disabled={!batchOptions.data || batchPage >= batchOptions.data.totalPages || batchOptions.isFetching}
                  onClick={() => setBatchPage(value => value + 1)}>Next batches</button>
              </div>
            </div>
            <div className="management-action-submit-row">
              <span>{countLines.length} batch line(s) entered. Blank rows are not posted.</span>
              <button className="primary-action" type="submit"
                disabled={!branchId || !countedOn || countLines.length === 0 || invalidCountInput || stockCountMutation.isPending}>
                {stockCountMutation.isPending ? 'Posting count…' : 'Post stock count'}
              </button>
            </div>
          </form>
        )}

        {actionMode === 'waste' && branchId && (
          <form className="management-action-form" onSubmit={submitWaste}>
            <div className="feature-panel-heading">
              <div><h3>Record inventory waste</h3>
                <p>Waste posting reduces available stock immediately and records the selected reason and actor in the inventory ledger.</p>
              </div>
            </div>
            {batchOptions.isLoading ? (
              <div className="empty-state">Loading branch batches…</div>
            ) : batchOptions.isError ? (
              <div className="error-state">{apiErrorMessage(batchOptions.error)}</div>
            ) : wasteEligibleBatches.length === 0 ? (
              <div className="empty-state">No unreserved, positive-balance batches can be written off for this branch and search.</div>
            ) : (
              <div className="management-action-form-grid">
                <label>Batch to write off
                  <select value={wasteBatchId} onChange={event => {
                    const nextBatchId = event.target.value;
                    const nextBatch = wasteEligibleBatches.find(batch => batch.batchId === nextBatchId);
                    setWasteBatchId(nextBatchId);
                    setWasteQuantity('');
                    setWasteCategory(nextBatch?.status.toLowerCase() === 'expired' ||
                      Boolean(nextBatch?.expiresOn && nextBatch.expiresOn < localToday(selectedBranch?.timeZoneId))
                      ? 'Expired' : 'Spoilage');
                    setWasteIdempotencyKey(newRequestKey('mgmt-waste-'));
                  }} required>
                    <option value="">Select a batch</option>
                    {wasteEligibleBatches.map(batch => (
                      <option value={batch.batchId} key={batch.batchId}>{batchLabel(batch)}</option>
                    ))}
                  </select>
                </label>
                <label>Waste category
                  <select value={wasteCategory} onChange={event => {
                    setWasteCategory(event.target.value as ManagementWasteRequest['category']);
                    setWasteIdempotencyKey(newRequestKey('mgmt-waste-'));
                  }}>
                    <option value="Spoilage">Spoilage</option>
                    <option value="Expired">Expired</option>
                    <option value="Damaged">Damaged</option>
                    <option value="Preparation">Preparation</option>
                    <option value="Contamination">Contamination</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label>Quantity to write off
                  <input type="number" min="0.000001" max={wasteBatch?.availableQuantity ?? 100000000}
                    step="0.000001" value={wasteQuantity} inputMode="decimal"
                    onChange={event => {
                      setWasteQuantity(event.target.value);
                      setWasteIdempotencyKey(newRequestKey('mgmt-waste-'));
                    }} required />
                  {wasteBatch && <small>Available to write off: {formatQuantity(wasteBatch.availableQuantity, wasteBatch.unitCode)} · On hand: {formatQuantity(wasteBatch.onHandQuantity, wasteBatch.unitCode)} · {wasteBatch.status}</small>}
                </label>
                <label>Reason
                  <input value={wasteReason} maxLength={500}
                    onChange={event => {
                      setWasteReason(event.target.value);
                      setWasteIdempotencyKey(newRequestKey('mgmt-waste-'));
                    }}
                    placeholder="Describe why the stock is being written off" required />
                </label>
              </div>
            )}
            {batchOptions.data && batchOptions.data.totalPages > 1 && (
              <div className="management-operations-pagination">
                <span>{batchOptions.data.totalCount.toLocaleString()} available batches · page {batchPage} of {batchOptions.data.totalPages}</span>
                <div>
                  <button className="subtle-action" type="button"
                    disabled={batchPage <= 1 || batchOptions.isFetching}
                    onClick={() => {
                      setWasteBatchId('');
                      setWasteQuantity('');
                      setBatchPage(value => Math.max(1, value - 1));
                    }}>Previous batches</button>
                  <button className="subtle-action" type="button"
                    disabled={batchPage >= batchOptions.data.totalPages || batchOptions.isFetching}
                    onClick={() => {
                      setWasteBatchId('');
                      setWasteQuantity('');
                      setBatchPage(value => value + 1);
                    }}>Next batches</button>
                </div>
              </div>
            )}
            <div className="management-action-submit-row">
              <span>Posting is immediate and idempotent; over-writing available stock is rejected by the API.</span>
              <button className="primary-action" type="submit"
                disabled={!wasteQuantityValid || !wasteReason.trim() || wasteMutation.isPending}>
                {wasteMutation.isPending ? 'Posting waste…' : 'Post waste record'}
              </button>
            </div>
          </form>
        )}
      </section>

      {branchId ? (
        <ManagementInventoryHistory key={branchId} branchId={branchId} timeZoneId={selectedBranch?.timeZoneId} />
      ) : (
        <section className="feature-panel">
          <h2>Count and waste history</h2>
          <p>Select one branch to review its posted physical counts and waste records.</p>
        </section>
      )}

      <p className="muted-copy management-operations-footnote">
        Stock counts post only physical-versus-system variance. Waste requires a category and explanation.
        Both commands are restricted to the OrganizationAdmin Management context and an enabled branch.
        Transfers, order cancellation, refunds and supplier returns remain in their separate controlled workflows.
      </p>
    </div>
  );
}
