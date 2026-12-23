import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw, Search, Boxes } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { getBranches, type BranchChoice } from '../../../lib/identity';
import {
  managementOperationsService,
  type ManagementInventoryItem,
} from '../services/management-api';

const PAGE_SIZE = 25;

function formatQuantity(value: number, unit: string): string {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(value) + ' ' + unit;
}

export function ManagementInventoryPage() {
  const [branchId, setBranchId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const branches = useQuery<BranchChoice[]>({
    queryKey: ['management', 'operational-branches'],
    queryFn: getBranches,
    staleTime: 30_000,
  });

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

  const items = inventory.data?.items ?? [];
  const refresh = () => { void Promise.all([branches.refetch(), inventory.refetch()]); };

  return (
    <div className="feature-page management-operations-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />ORGANIZATION SUPPLY CHAIN</div>
          <h1>Inventory</h1>
          <p>Read-only stock visibility across branches enabled for the Management application.</p>
        </div>
        <button className="subtle-action" type="button" onClick={refresh} disabled={inventory.isFetching}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh
        </button>
      </div>

      <section className="feature-panel">
        <div className="management-operations-filters">
          <label>
            Branch
            <select value={branchId} onChange={event => { setBranchId(event.target.value); setPage(1); }}>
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
                onChange={event => { setSearch(event.target.value); setPage(1); }}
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
      <p className="muted-copy management-operations-footnote">
        Quantities are grouped only when branch, product, variant and stock unit match. This workspace does not adjust stock,
        dispatch transfers, quarantine batches or record waste; those remain controlled Operations workflows.
      </p>
    </div>
  );
}
