import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, Eye, FileClock, Search, Trash2, X } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import {
  managementOperationsService,
  type ManagementStockCount,
  type ManagementWasteRecord,
} from '../services/management-api';

const HISTORY_PAGE_SIZE = 10;

type HistoryMode = 'counts' | 'waste';

function formatTimestamp(value: string, timeZoneId?: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...(timeZoneId ? { timeZone: timeZoneId } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }
}

function formatDate(value: string): string {
  const [year, month, day] = value.split('-');
  return year && month && day ? year + '-' + month + '-' + day : value;
}

function CountDetails({ record, timeZoneId }: { record: ManagementStockCount; timeZoneId?: string }) {
  return (
    <section className="management-history-detail feature-panel" aria-label={'Stock count ' + record.countNumber + ' details'}>
      <div className="feature-panel-heading">
        <div>
          <div className="section-overline">POSTED STOCK COUNT</div>
          <h3>{record.countNumber}</h3>
          <p>Counted {formatDate(record.countedOn)} · {record.status} · {formatTimestamp(record.postedAtUtc, timeZoneId)}</p>
        </div>
        <span className="status-pill">{record.items.length} lines</span>
      </div>
      {record.notes && <p className="management-history-notes">{record.notes}</p>}
      {record.items.length === 0 ? (
        <div className="empty-state">This stock count has no recorded batch lines.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table management-operations-table">
            <thead>
              <tr><th>Batch</th><th>System quantity</th><th>Physical quantity</th><th>Variance</th></tr>
            </thead>
            <tbody>
              {record.items.map(line => (
                <tr key={line.batchId}>
                  <td><b>{line.batchNumber}</b></td>
                  <td>{line.systemQuantity.toLocaleString()}</td>
                  <td>{line.countedQuantity.toLocaleString()}</td>
                  <td className={line.variance < 0 ? 'management-history-negative' : line.variance > 0 ? 'management-history-positive' : ''}>
                    {line.variance > 0 ? '+' : ''}{line.variance.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function WasteDetails({ record, timeZoneId }: { record: ManagementWasteRecord; timeZoneId?: string }) {
  return (
    <section className="management-history-detail feature-panel" aria-label={'Waste record ' + record.wasteNumber + ' details'}>
      <div className="feature-panel-heading">
        <div>
          <div className="section-overline">POSTED WASTE RECORD</div>
          <h3>{record.wasteNumber}</h3>
          <p>{record.category} · {formatTimestamp(record.recordedAtUtc, timeZoneId)}</p>
        </div>
        <span className="status-pill">{record.items.length} lines</span>
      </div>
      <p className="management-history-notes">{record.reason}</p>
      {record.items.length === 0 ? (
        <div className="empty-state">This waste record has no batch lines.</div>
      ) : (
        <div className="table-wrap">
          <table className="data-table management-operations-table">
            <thead><tr><th>Batch</th><th>Quantity written off</th></tr></thead>
            <tbody>
              {record.items.map(line => (
                <tr key={line.batchId}>
                  <td><b>{line.batchNumber}</b></td>
                  <td>{line.quantity.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function ManagementInventoryHistory({ branchId, timeZoneId }: { branchId: string; timeZoneId?: string }) {
  const [mode, setMode] = useState<HistoryMode>('counts');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedCountId, setSelectedCountId] = useState('');
  const [selectedWasteId, setSelectedWasteId] = useState('');

  const stockCounts = useQuery({
    queryKey: ['management', 'inventory-history', 'stock-counts', branchId, search, page],
    queryFn: () => managementOperationsService.stockCounts(branchId, {
      ...(search.trim() ? { search: search.trim() } : {}),
      page,
      pageSize: HISTORY_PAGE_SIZE,
    }),
    enabled: Boolean(branchId && mode === 'counts'),
    staleTime: 15_000,
  });

  const wasteRecords = useQuery({
    queryKey: ['management', 'inventory-history', 'waste', branchId, search, page],
    queryFn: () => managementOperationsService.wasteRecords(branchId, {
      ...(search.trim() ? { search: search.trim() } : {}),
      page,
      pageSize: HISTORY_PAGE_SIZE,
    }),
    enabled: Boolean(branchId && mode === 'waste'),
    staleTime: 15_000,
  });

  const stockCountDetail = useQuery({
    queryKey: ['management', 'inventory-history', 'stock-count', branchId, selectedCountId],
    queryFn: () => managementOperationsService.stockCount(branchId, selectedCountId),
    enabled: Boolean(branchId && selectedCountId && mode === 'counts'),
  });

  const wasteRecordDetail = useQuery({
    queryKey: ['management', 'inventory-history', 'waste-record', branchId, selectedWasteId],
    queryFn: () => managementOperationsService.wasteRecord(branchId, selectedWasteId),
    enabled: Boolean(branchId && selectedWasteId && mode === 'waste'),
  });

  const activePage = mode === 'counts' ? stockCounts.data : wasteRecords.data;
  const isLoading = mode === 'counts' ? stockCounts.isLoading : wasteRecords.isLoading;
  const isError = mode === 'counts' ? stockCounts.isError : wasteRecords.isError;
  const error = mode === 'counts' ? stockCounts.error : wasteRecords.error;
  const refresh = () => {
    if (mode === 'counts') void stockCounts.refetch();
    else void wasteRecords.refetch();
  };

  function changeMode(next: HistoryMode) {
    setMode(next);
    setPage(1);
    setSelectedCountId('');
    setSelectedWasteId('');
  }

  function closeDetails() {
    setSelectedCountId('');
    setSelectedWasteId('');
  }

  return (
    <section className="management-history feature-panel">
      <div className="feature-panel-heading">
        <div>
          <div className="section-overline">INVENTORY AUDIT TRAIL</div>
          <h2>Count and waste history</h2>
          <p>Review posted records and the ledger lines created by each action.</p>
        </div>
        <button className="subtle-action" type="button" onClick={refresh} disabled={isLoading}>
          <FileClock size={15} aria-hidden="true" /> Refresh
        </button>
      </div>

      <div className="management-history-toolbar">
        <div className="management-history-tabs" role="group" aria-label="Inventory history type">
          <button className={mode === 'counts' ? 'active' : ''} type="button" aria-pressed={mode === 'counts'}
            onClick={() => changeMode('counts')}>
            <ClipboardList size={16} aria-hidden="true" /> Stock counts
          </button>
          <button className={mode === 'waste' ? 'active' : ''} type="button" aria-pressed={mode === 'waste'}
            onClick={() => changeMode('waste')}>
            <Trash2 size={16} aria-hidden="true" /> Waste records
          </button>
        </div>
        <label className="management-history-search">
          <span className="sr-only">Search history</span>
          <Search size={15} aria-hidden="true" />
          <input type="search" value={search} maxLength={100}
            placeholder={mode === 'counts' ? 'Search count number or notes' : 'Search waste number or reason'}
            onChange={event => {
              setSearch(event.target.value);
              setPage(1);
              closeDetails();
            }} />
        </label>
      </div>

      {isLoading ? (
        <div className="empty-state" role="status">Loading inventory history…</div>
      ) : isError ? (
        <div className="error-state" role="alert">{apiErrorMessage(error)}</div>
      ) : mode === 'counts' ? (
        stockCounts.data?.items.length ? (
          <div className="table-wrap">
            <table className="data-table management-operations-table">
              <thead><tr><th>Count number</th><th>Counted on</th><th>Posted</th><th>Status</th><th>Lines</th><th>Notes</th><th>Details</th></tr></thead>
              <tbody>
                {stockCounts.data.items.map(record => (
                  <tr key={record.id}>
                    <td><b>{record.countNumber}</b></td>
                    <td>{formatDate(record.countedOn)}</td>
                    <td>{formatTimestamp(record.postedAtUtc, timeZoneId)}</td>
                    <td><span className="status-pill">{record.status}</span></td>
                    <td>{record.lineCount}</td>
                    <td className="management-history-long-text">{record.notes || '—'}</td>
                    <td>
                      <button className="subtle-action management-history-view" type="button"
                        onClick={() => setSelectedCountId(record.id)}>
                        <Eye size={15} aria-hidden="true" /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">No posted stock counts match this branch and search.</div>
        )
      ) : wasteRecords.data?.items.length ? (
        <div className="table-wrap">
          <table className="data-table management-operations-table">
            <thead><tr><th>Waste number</th><th>Category</th><th>Recorded</th><th>Reason</th><th>Lines</th><th>Details</th></tr></thead>
            <tbody>
              {wasteRecords.data.items.map(record => (
                <tr key={record.id}>
                  <td><b>{record.wasteNumber}</b></td>
                  <td><span className="status-pill">{record.category}</span></td>
                  <td>{formatTimestamp(record.recordedAtUtc, timeZoneId)}</td>
                  <td className="management-history-long-text">{record.reason}</td>
                  <td>{record.lineCount}</td>
                  <td>
                    <button className="subtle-action management-history-view" type="button"
                      onClick={() => setSelectedWasteId(record.id)}>
                      <Eye size={15} aria-hidden="true" /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-state">No posted waste records match this branch and search.</div>
      )}

      {activePage && (
        <div className="management-operations-pagination">
          <span>{activePage.totalCount.toLocaleString()} records</span>
          <div>
            <button className="subtle-action" type="button" disabled={page <= 1 || (mode === 'counts' ? stockCounts.isFetching : wasteRecords.isFetching)}
              onClick={() => { setPage(value => Math.max(1, value - 1)); closeDetails(); }}>Previous</button>
            <span>Page {activePage.page} of {Math.max(1, activePage.totalPages)}</span>
            <button className="subtle-action" type="button"
              disabled={page >= activePage.totalPages || (mode === 'counts' ? stockCounts.isFetching : wasteRecords.isFetching)}
              onClick={() => { setPage(value => value + 1); closeDetails(); }}>Next</button>
          </div>
        </div>
      )}

      {selectedCountId && (
        <div className="management-history-expanded">
          <div className="management-history-expanded-heading">
            <b>Stock count detail</b>
            <button className="icon-action" type="button" onClick={closeDetails} aria-label="Close stock count details">
              <X size={16} />
            </button>
          </div>
          {stockCountDetail.isLoading ? <div className="empty-state">Loading stock count detail…</div> :
            stockCountDetail.isError ? <div className="error-state" role="alert">{apiErrorMessage(stockCountDetail.error)}</div> :
              stockCountDetail.data ? <CountDetails record={stockCountDetail.data} timeZoneId={timeZoneId} /> : null}
        </div>
      )}

      {selectedWasteId && (
        <div className="management-history-expanded">
          <div className="management-history-expanded-heading">
            <b>Waste record detail</b>
            <button className="icon-action" type="button" onClick={closeDetails} aria-label="Close waste record details">
              <X size={16} />
            </button>
          </div>
          {wasteRecordDetail.isLoading ? <div className="empty-state">Loading waste record detail…</div> :
            wasteRecordDetail.isError ? <div className="error-state" role="alert">{apiErrorMessage(wasteRecordDetail.error)}</div> :
              wasteRecordDetail.data ? <WasteDetails record={wasteRecordDetail.data} timeZoneId={timeZoneId} /> : null}
        </div>
      )}
    </section>
  );
}
