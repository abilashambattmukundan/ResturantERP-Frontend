import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiErrorMessage } from '../../../lib/api';
import { openRazorpayCheckout } from '../../../lib/razorpay';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { CashierSessionPanel } from '../components/CashierSessionPanel';
import { posOrderService } from '../services/pos-api';
import type { PosRegister } from '../services/pos-api';
import { orderEntryService } from '../../../shared/services/order-entry-api';
import type { BranchOrderListFilters, OrderSummary } from '../../../shared/services/order-entry-api';
import type { PaymentRequest } from '../../../shared/components/OrderEntryWorkspace';

const PAGE_SIZE = 25;
type PaymentMethod = PaymentRequest['method'];

function formatStatus(value: string): string {
  return value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' ')
    .replace(/^\w/, character => character.toUpperCase());
}

function orderAmount(order: OrderSummary): number {
  return Number(order.grandTotal ?? order.totalAmount ?? 0);
}

function capturedAmount(order: OrderSummary): number {
  return (order.payments ?? []).filter(payment => payment.status.toLowerCase() === 'captured')
    .reduce((total, payment) => total + Number(payment.amount), 0);
}

function formatAmount(order: OrderSummary, amount: number): string {
  const currency = order.currencyCode || 'INR';
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);
  } catch {
    return currency + ' ' + amount.toFixed(2);
  }
}

function dateToStartUtc(value: string): string | undefined {
  return value ? new Date(value + 'T00:00:00').toISOString() : undefined;
}

function dateToEndUtc(value: string): string | undefined {
  return value ? new Date(value + 'T23:59:59.999').toISOString() : undefined;
}

export function PosActiveOrdersPage({ view = 'orders' }: { view?: 'orders' | 'payments' }) {
  const branchId = useCurrentBranchId();
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<'active' | 'all'>(view === 'payments' ? 'all' : 'active');
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [requestedRegisterId, setRequestedRegisterId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [message, setMessage] = useState('');

  const filters = useMemo<BranchOrderListFilters>(() => ({
    activeOnly: scope === 'active',
    ...(status ? { status } : {}),
    ...(channel ? { channel } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(fromDate ? { fromUtc: dateToStartUtc(fromDate) } : {}),
    ...(toDate ? { toUtc: dateToEndUtc(toDate) } : {}),
    page,
    pageSize: PAGE_SIZE,
  }), [scope, status, channel, search, fromDate, toDate, page]);

  const ordersQuery = useQuery({
    queryKey: ['pos', 'branch-orders', branchId, filters],
    queryFn: () => orderEntryService.listForBranch(branchId!, filters),
    enabled: Boolean(branchId),
    refetchInterval: 15000,
  });

  const registersQuery = useQuery({
    queryKey: ['pos', 'registers', branchId],
    queryFn: () => posOrderService.listRegisters(branchId!),
    enabled: Boolean(branchId),
    refetchInterval: 10000,
  });

  const activeRegisters = (registersQuery.data ?? []).filter(register => register.isActive);
  const selectedRegister: PosRegister | undefined =
    activeRegisters.find(register => register.id === requestedRegisterId) ??
    activeRegisters.find(register => register.hasOpenSession) ??
    activeRegisters[0];

  const refreshOrders = async () => {
    await queryClient.invalidateQueries({ queryKey: ['pos', 'branch-orders', branchId] });
  };

  const confirmOrder = useMutation({
    mutationFn: (orderId: string) => orderEntryService.confirm(orderId),
    onSuccess: async () => {
      setMessage('Order confirmed and sent to the kitchen.');
      await refreshOrders();
      await queryClient.invalidateQueries({ queryKey: ['kitchen', 'tickets', branchId] });
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const cancelOrder = useMutation({
    mutationFn: (orderId: string) => orderEntryService.cancel(orderId),
    onSuccess: async () => {
      setMessage('Order cancellation recorded.');
      await refreshOrders();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const collectPayment = useMutation({
    mutationFn: async (input: { order: OrderSummary; method: PaymentMethod; amount?: number }) => {
      if (!branchId || !selectedRegister?.hasOpenSession) {
        throw new Error('Open a cashier session on an active register before collecting payment.');
      }
      const request: PaymentRequest = {
        method: input.method,
        idempotencyKey: crypto.randomUUID(),
        registerId: selectedRegister.id,
        ...(input.amount !== undefined ? { amount: input.amount } : {}),
      };
      const payment = await posOrderService.startPosPayment(branchId, input.order.id, request);
      if (input.method !== 'Cash') {
        if (!payment.gatewayOrderId || !payment.gatewayKeyId) {
          throw new Error('The payment gateway did not return a checkout order and public key.');
        }
        await openRazorpayCheckout({
          key: payment.gatewayKeyId,
          orderId: payment.gatewayOrderId,
          amount: payment.amount,
          currency: payment.currencyCode,
          name: 'Restaurant',
          description: 'Order ' + (input.order.orderNumber ?? input.order.id),
          customerName: input.order.customerName ?? undefined,
          customerPhone: input.order.customerPhone ?? undefined,
          onSuccess: () => {
            setMessage('Payment submitted. Final status is confirmed by the verified payment webhook.');
            void refreshOrders();
          },
        });
      }
      return payment;
    },
    onSuccess: async (_payment, input) => {
      setPaymentAmount('');
      setMessage(input.method === 'Cash'
        ? 'Cash payment captured by the backend.'
        : 'Secure checkout opened. Payment status will update after webhook verification.');
      await refreshOrders();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const setScopeAndReset = (value: 'active' | 'all') => {
    setScope(value);
    setPage(1);
  };

  const setStatusAndReset = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const setDateRange = (from: string, to: string) => {
    setFromDate(from);
    setToDate(to);
    setPage(1);
  };

  const items = ordersQuery.data?.items ?? [];
  const selectedOrder = items.find(order => order.id === expandedOrderId);
  const due = selectedOrder ? Math.max(0, orderAmount(selectedOrder) - capturedAmount(selectedOrder)) : 0;
  const canSubmitPayment = Boolean(selectedOrder && selectedRegister?.hasOpenSession &&
    selectedOrder.status.toLowerCase() !== 'placed' && due > 0 &&
    (!paymentAmount.trim() || (Number.isFinite(Number(paymentAmount)) &&
      Number(paymentAmount) > 0 && Number(paymentAmount) <= due)));

  return (
    <div className="pos-active-orders">
      <section className="feature-panel pos-active-orders-intro">
        <div className="feature-panel-heading">
          <div>
            <h2>{view === 'payments' ? 'Payments & settlement' : 'Active orders'}</h2>
            <p>{view === 'payments' ? 'Review captured and pending payment attempts, collect outstanding balances and follow secure gateway settlement.' : 'Monitor branch orders, confirm kitchen tickets and collect outstanding payments.'}</p>
          </div>
          <span className="pos-order-refresh">Refreshes every 15 seconds</span>
        </div>

        {!branchId && <p className="notice" role="status">Select an authorized branch to view its orders.</p>}

        <div className="pos-order-filters">
          <label>
            View
            <select value={scope} onChange={event => setScopeAndReset(event.target.value as 'active' | 'all')}>
              <option value="active">Active orders</option>
              <option value="all">All orders</option>
            </select>
          </label>
          <label>
            Search
            <input
              type="search"
              value={search}
              maxLength={100}
              onChange={event => { setSearch(event.target.value); setPage(1); }}
              placeholder="Order, customer, phone or table"
            />
          </label>
          <label>
            Status
            <select value={status} onChange={event => setStatusAndReset(event.target.value)}>
              <option value="">Any status</option>
              <option value="Placed">Placed</option>
              <option value="Confirmed">Confirmed</option>
              <option value="InPreparation">In preparation</option>
              <option value="Ready">Ready</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </label>
          <label>
            Channel
            <select value={channel} onChange={event => { setChannel(event.target.value); setPage(1); }}>
              <option value="">All channels</option>
              <option value="DineIn">Dine in</option>
              <option value="Takeaway">Takeaway</option>
              <option value="Delivery">Delivery</option>
              <option value="Online">Online</option>
            </select>
          </label>
          <label>
            From date
            <input type="date" value={fromDate} max={toDate || undefined}
              onChange={event => setDateRange(event.target.value, toDate)} />
          </label>
          <label>
            To date
            <input type="date" value={toDate} min={fromDate || undefined}
              onChange={event => setDateRange(fromDate, event.target.value)} />
          </label>
        </div>
      </section>

      <section className="feature-panel pos-order-register-panel">
        <div className="feature-panel-heading">
          <div>
            <h3>Cashier register</h3>
            <p>Payments from Active Orders are linked to the selected open drawer session.</p>
          </div>
        </div>
        {registersQuery.isLoading ? <p>Loading registers…</p> : registersQuery.isError
          ? <p className="error-text">{apiErrorMessage(registersQuery.error)}</p>
          : activeRegisters.length === 0
            ? <p className="notice">No active register is configured. Set up a register in the <Link to="/modules/register">Register workspace</Link>.</p>
            : (
              <>
                <label className="pos-order-register-select">
                  Active register
                  <select value={selectedRegister?.id ?? ''} onChange={event => setRequestedRegisterId(event.target.value)}>
                    {activeRegisters.map(register => (
                      <option key={register.id} value={register.id}>
                        {register.code} · {register.name}{register.hasOpenSession ? ' · Session open' : ' · Session closed'}
                      </option>
                    ))}
                  </select>
                </label>
                {selectedRegister && <CashierSessionPanel registerId={selectedRegister.id} />}
              </>
            )}
      </section>

      {message && <p className="pos-order-message" role="status">{message}</p>}

      <section className="pos-order-list" aria-label="Branch orders">
        {ordersQuery.isLoading && <div className="feature-panel"><p>Loading branch orders…</p></div>}
        {ordersQuery.isError && <div className="feature-panel"><p className="error-text">{apiErrorMessage(ordersQuery.error)}</p></div>}
        {!ordersQuery.isLoading && !ordersQuery.isError && items.length === 0 &&
          <div className="feature-panel"><p>No orders match the selected branch and filters.</p></div>}

        {items.map(order => {
          const isExpanded = expandedOrderId === order.id;
          const paid = capturedAmount(order);
          const balance = Math.max(0, orderAmount(order) - paid);
          return (
            <article className="feature-panel pos-order-card" key={order.id}>
              <div className="pos-order-card-header">
                <div>
                  <span className="pos-order-eyebrow">{order.orderNumber ?? 'Order'}</span>
                  <h3>{order.customerName || 'Walk-in customer'}</h3>
                  <p>{order.createdAtUtc ? new Date(order.createdAtUtc).toLocaleString() : 'Creation time unavailable'}</p>
                  <small>{formatStatus(order.channel ?? 'Unknown channel')}{order.tableLabel ? ' · Table ' + order.tableLabel : ''}</small>
                </div>
                <div className="pos-order-card-status">
                  <span className={'pos-order-status status-' + order.status.toLowerCase()}>{formatStatus(order.status)}</span>
                  <strong>{formatAmount(order, orderAmount(order))}</strong>
                  <small>{balance > 0 ? 'Due ' + formatAmount(order, balance) : 'Paid ' + formatAmount(order, paid)}</small>
                </div>
              </div>
              {order.customerPhone && <p className="pos-order-customer-phone">Customer phone: {order.customerPhone}</p>}
              <div className="pos-order-card-actions">
                <button type="button" className="subtle-action"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}>
                  {isExpanded ? 'Hide details' : 'View details'}
                </button>
                {order.status.toLowerCase() === 'placed' && (
                  <>
                    <button type="button" className="primary-action"
                      disabled={confirmOrder.isPending}
                      onClick={() => confirmOrder.mutate(order.id)}>
                      {confirmOrder.isPending ? 'Confirming…' : 'Confirm & send to kitchen'}
                    </button>
                    <button type="button" className="subtle-action danger"
                      disabled={cancelOrder.isPending}
                      onClick={() => cancelOrder.mutate(order.id)}>
                      {cancelOrder.isPending ? 'Cancelling…' : 'Cancel order'}
                    </button>
                  </>
                )}
              </div>

              {isExpanded && (
                <div className="pos-order-details">
                  <div className="pos-order-detail-heading">
                    <h4>Order details</h4>
                    <small>Order ID: {order.id}</small>
                  </div>
                  <div className="pos-order-lines">
                    {(order.items ?? []).map(line => (
                      <div className="pos-order-line" key={line.id}>
                        <span>{line.productName} × {line.quantity}</span>
                        <strong>{formatAmount(order, Number(line.lineTotal))}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="pos-order-payment-summary">
                    <span>Subtotal <strong>{formatAmount(order, Number(order.subtotal ?? 0))}</strong></span>
                    <span>Tax <strong>{formatAmount(order, Number(order.taxTotal ?? 0))}</strong></span>
                    <span>Captured <strong>{formatAmount(order, paid)}</strong></span>
                    <span>Outstanding <strong>{formatAmount(order, balance)}</strong></span>
                  </div>
                  {(order.payments ?? []).length > 0 && (
                    <div className="pos-order-payments">
                      <h4>Payment attempts</h4>
                      {(order.payments ?? []).map(payment => (
                        <div key={payment.id}>
                          <span>{payment.method} · {formatStatus(payment.status)}</span>
                          <strong>{formatAmount(order, Number(payment.amount))}</strong>
                        </div>
                      ))}
                    </div>
                  )}

                  {balance > 0 && order.status.toLowerCase() !== 'placed' && (
                    <div className="pos-order-collect">
                      <h4>Collect payment</h4>
                      {!selectedRegister?.hasOpenSession &&
                        <p className="notice">Open a cashier session above before accepting payment.</p>}
                      <div className="pos-order-payment-form">
                        <label>
                          Method
                          <select value={paymentMethod} onChange={event => setPaymentMethod(event.target.value as PaymentMethod)}>
                            <option value="Cash">Cash</option>
                            <option value="Card">Card</option>
                            <option value="Upi">UPI</option>
                          </select>
                        </label>
                        <label>
                          Split amount (optional)
                          <input type="number" min="0.01" max={balance} step="0.01"
                            value={paymentAmount} onChange={event => setPaymentAmount(event.target.value)}
                            placeholder={'Full balance ' + balance.toFixed(2)} />
                        </label>
                        <button type="button" className="primary-action"
                          disabled={!canSubmitPayment || collectPayment.isPending}
                          onClick={() => collectPayment.mutate({
                            order,
                            method: paymentMethod,
                            ...(paymentAmount.trim() ? { amount: Number(paymentAmount) } : {}),
                          })}>
                          {collectPayment.isPending ? 'Processing…' : paymentMethod === 'Cash' ? 'Record cash payment' : 'Open secure checkout'}
                        </button>
                      </div>
                      <small>Payment settlement is read from the backend; gateway payment completion is verified by webhook.</small>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </section>

      {ordersQuery.data && ordersQuery.data.totalPages > 1 && (
        <div className="pos-order-pagination">
          <button type="button" className="subtle-action" disabled={page <= 1}
            onClick={() => setPage(value => Math.max(1, value - 1))}>Previous</button>
          <span>Page {ordersQuery.data.page} of {ordersQuery.data.totalPages} · {ordersQuery.data.totalCount} orders</span>
          <button type="button" className="subtle-action"
            disabled={page >= ordersQuery.data.totalPages}
            onClick={() => setPage(value => value + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
