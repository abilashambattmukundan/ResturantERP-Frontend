import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiErrorMessage } from '../../../lib/api';
import { openRazorpayCheckout } from '../../../lib/razorpay';
import { billSplitApi } from '../services/bill-split-api';
import type {
  BillSplit,
  BillSplitParticipant,
  BillSplitPaymentRequest,
  GuestReceipt,
} from '../types/bill-split';

type OrderLineSummary = {
  id: string;
  productName: string;
  quantity: number;
  lineTotal: number;
};

type WaiterBillSplitPanelProps = {
  branchId: string;
  orderId: string;
  orderNumber: string;
  currencyCode: string;
  items: OrderLineSummary[];
  customerName?: string | null;
  customerPhone?: string | null;
  initialSplit?: BillSplit | null;
};

type ParticipantDraft = {
  key: string;
  displayName: string;
  seatLabel: string;
};

type PaymentResult = {
  gatewayOrderId?: string | null;
  gatewayKeyId?: string | null;
  amount: number;
  currencyCode: string;
};

const makeParticipant = (index: number): ParticipantDraft => ({
  key: crypto.randomUUID(),
  displayName: 'Guest ' + (index + 1),
  seatLabel: 'A' + (index + 1),
});

export function WaiterBillSplitPanel({
  branchId,
  orderId,
  orderNumber,
  currencyCode,
  items,
  customerName,
  customerPhone,
  initialSplit,
}: WaiterBillSplitPanelProps) {
  const [participants, setParticipants] = useState<ParticipantDraft[]>([
    makeParticipant(0),
    makeParticipant(1),
  ]);
  const [split, setSplit] = useState<BillSplit | null>(initialSplit ?? null);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [methods, setMethods] = useState<
    Record<string, BillSplitPaymentRequest['method']>
  >({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [lastReceipt, setLastReceipt] = useState<GuestReceipt | null>(null);

  const create = useMutation({
    mutationFn: () =>
      billSplitApi.create(branchId, orderId, {
        participants: participants.map(({ displayName, seatLabel }) => ({
          displayName: displayName.trim(),
          seatLabel: seatLabel.trim() || null,
        })),
      }),
    onSuccess: value => {
      setSplit(value);
      setMessage('Guest bill created. Allocate every item before finalizing.');
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const allocate = useMutation({
    mutationFn: () =>
      billSplitApi.allocate(
        branchId,
        orderId,
        Object.entries(quantities).flatMap(([key, raw]) => {
          const quantity = Number(raw);
          if (!Number.isFinite(quantity) || quantity <= 0) return [];
          const [participantId, orderLineId] = key.split(':');
          return [{ participantId, orderLineId, quantity }];
        }),
      ),
    onSuccess: value => {
      setSplit(value);
      setQuantities({});
      setMessage(
        'Item quantities saved. Check the remaining quantities before finalizing.',
      );
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const finalize = useMutation({
    mutationFn: () => billSplitApi.finalize(branchId, orderId),
    onSuccess: value => {
      setSplit(value);
      setMessage('Bill split finalized. Guest payments can now be collected.');
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const reopen = useMutation({
    mutationFn: () => billSplitApi.reopen(branchId, orderId),
    onSuccess: value => {
      setSplit(value);
      setLastReceipt(null);
      setQuantities({});
      setMessage('Guest allocations reopened. Reassign every item and finalize again before collecting payment.');
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const refresh = async () => {
    try {
      setSplit(await billSplitApi.get(branchId, orderId));
    } catch (error) {
      setMessage(apiErrorMessage(error));
    }
  };

  const receipt = useMutation({
    mutationFn: (participantId: string) =>
      billSplitApi.printGuestReceipt(branchId, orderId, participantId),
    onSuccess: value => {
      setLastReceipt(value);
      setMessage(
        'Guest receipt ' + value.printNumber +
        (value.isReprint ? ' reprint' : '') + ' recorded for ' + value.guestName + '.',
      );
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const payment = useMutation({
    mutationFn: async (input: {
      participantId: string;
      method: BillSplitPaymentRequest['method'];
      amount?: number;
      idempotencyKey: string;
    }) => {
      const result = (await billSplitApi.payParticipant(
        branchId,
        orderId,
        input.participantId,
        {
          method: input.method,
          idempotencyKey: input.idempotencyKey,
          ...(input.amount === undefined ? {} : { amount: input.amount }),
        },
      )) as PaymentResult;

      if (input.method !== 'Cash') {
        if (!result.gatewayOrderId || !result.gatewayKeyId) {
          throw new Error(
            'The payment gateway did not return a checkout order and public key.',
          );
        }
        await openRazorpayCheckout({
          key: result.gatewayKeyId,
          orderId: result.gatewayOrderId,
          amount: result.amount,
          currency: result.currencyCode,
          name: 'Restaurant',
          description: 'Order ' + orderNumber + ' · guest settlement',
          customerName: customerName ?? '',
          customerPhone: customerPhone ?? '',
          onSuccess: () => {
            setMessage('Payment submitted. Refresh after gateway verification.');
            void refresh();
          },
        });
      }
      return result;
    },
    onSuccess: async (_, variables) => {
      if (variables.method === 'Cash') setMessage('Cash payment recorded.');
      await refresh();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const allocationValues = useMemo(() => {
    const values: Record<string, number> = {};
    for (const [key, raw] of Object.entries(quantities)) {
      const value = Number(raw);
      if (Number.isFinite(value) && value > 0) values[key] = value;
    }
    return values;
  }, [quantities]);

  const assignedByLine = (lineId: string) =>
    split?.participants.reduce(
      (sum, guest) =>
        sum +
        guest.allocations
          .filter(x => x.orderLineId === lineId)
          .reduce((part, x) => part + x.quantity, 0),
      0,
    ) ?? 0;

  const setQuantity = (participantId: string, lineId: string, value: string) =>
    setQuantities(current => ({
      ...current,
      [participantId + ':' + lineId]: value,
    }));

  const pay = (guest: BillSplitParticipant) => {
    const method = methods[guest.id] ?? 'Cash';
    const rawAmount = amounts[guest.id]?.trim();
    const amount = rawAmount ? Number(rawAmount) : undefined;

    if (
      amount !== undefined &&
      (!Number.isFinite(amount) || amount <= 0 || amount > guest.due)
    ) {
      setMessage(
        'Enter a payment amount greater than zero and no more than this guest’s due balance.',
      );
      return;
    }

    payment.mutate({
      participantId: guest.id,
      method,
      amount,
      idempotencyKey: crypto.randomUUID(),
    });
  };

  return (
    <section className="feature-panel waiter-bill-split">
      <div className="feature-panel-heading">
        <div>
          <h2>Split bill by guest</h2>
          <p>
            Order {orderNumber} · Allocate item quantities and settle each guest
            separately.
          </p>
        </div>
        {split && <span className="status-pill">{split.status}</span>}
      </div>

      {!split ? (
        <>
          <div className="form-grid">
            {participants.map((guest, index) => (
              <div className="form-grid" key={guest.key}>
                <label>
                  Guest {index + 1} name
                  <input
                    value={guest.displayName}
                    maxLength={120}
                    onChange={event =>
                      setParticipants(current =>
                        current.map(x =>
                          x.key === guest.key
                            ? { ...x, displayName: event.target.value }
                            : x,
                        ),
                      )
                    }
                  />
                </label>
                <label>
                  Seat label
                  <input
                    value={guest.seatLabel}
                    maxLength={32}
                    onChange={event =>
                      setParticipants(current =>
                        current.map(x =>
                          x.key === guest.key
                            ? { ...x, seatLabel: event.target.value }
                            : x,
                        ),
                      )
                    }
                  />
                </label>
                {participants.length > 2 && (
                  <button
                    className="subtle-action"
                    type="button"
                    onClick={() =>
                      setParticipants(current =>
                        current.filter(x => x.key !== guest.key),
                      )
                    }
                  >
                    Remove guest
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="action-row">
            <button
              className="subtle-action"
              type="button"
              disabled={participants.length >= 12}
              onClick={() =>
                setParticipants(current => [
                  ...current,
                  makeParticipant(current.length),
                ])
              }
            >
              Add guest
            </button>
            <button
              className="primary-action"
              type="button"
              disabled={
                create.isPending || participants.some(x => !x.displayName.trim())
              }
              onClick={() => create.mutate()}
            >
              {create.isPending ? 'Creating split…' : 'Create guest bill'}
            </button>
          </div>
        </>
      ) : (
        <>
          {split.status === 'draft' && (
            <div className="bill-split-allocation">
              <p>
                Assign quantities to guests. The server calculates each guest’s
                subtotal, tax and total from the original order.
              </p>
              {items.map(line => {
                const allocated = assignedByLine(line.id);
                const remaining = Math.max(0, line.quantity - allocated);
                return (
                  <div className="bill-split-line" key={line.id}>
                    <div>
                      <b>{line.productName}</b>
                      <small>
                        {allocated} of {line.quantity} allocated · {remaining}{' '}
                        remaining
                      </small>
                    </div>
                    <div className="bill-split-guest-quantities">
                      {split.participants.map(guest => {
                        const alreadyAllocated = guest.allocations.some(
                          x => x.orderLineId === line.id,
                        );
                        return (
                          <label key={guest.id}>
                            {guest.displayName}
                            <input
                              type="number"
                              min="0"
                              max={line.quantity}
                              step="0.001"
                              disabled={alreadyAllocated}
                              value={
                                alreadyAllocated
                                  ? ''
                                  : quantities[guest.id + ':' + line.id] ?? ''
                              }
                              onChange={event =>
                                setQuantity(
                                  guest.id,
                                  line.id,
                                  event.target.value,
                                )
                              }
                              placeholder={
                                alreadyAllocated ? 'Allocated' : 'Qty'
                              }
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {items.length === 0 && (
                <p className="notice">
                  Order line details were not returned by the order API. Refresh
                  the order from the Waiter workspace before editing this draft.
                </p>
              )}
              <div className="action-row">
                <button
                  className="subtle-action"
                  type="button"
                  disabled={
                    allocate.isPending ||
                    Object.keys(allocationValues).length === 0
                  }
                  onClick={() => allocate.mutate()}
                >
                  {allocate.isPending ? 'Saving allocation…' : 'Save item allocation'}
                </button>
                <button
                  className="primary-action"
                  type="button"
                  disabled={finalize.isPending || items.length === 0}
                  onClick={() => finalize.mutate()}
                >
                  {finalize.isPending ? 'Finalizing…' : 'Validate & finalize bill'}
                </button>
              </div>
            </div>
          )}

          <div className="bill-split-guests">
            {split.participants.map(guest => (
              <article className="bill-split-guest" key={guest.id}>
                <div className="feature-panel-heading">
                  <div>
                    <h3>{guest.displayName}</h3>
                    <p>
                      {guest.seatLabel || 'No seat label'} ·{' '}
                      {guest.allocations.length} item allocation(s)
                    </p>
                  </div>
                  <span className="status-pill">
                    {guest.due <= 0 && split.status !== 'draft'
                      ? 'Paid'
                      : split.status === 'draft'
                        ? 'Draft'
                        : 'Due'}
                  </span>
                </div>
                <div className="bill-split-amounts">
                  <span>
                    Total <b>{currencyCode} {guest.total.toFixed(2)}</b>
                  </span>
                  <span>
                    Paid <b>{currencyCode} {guest.paid.toFixed(2)}</b>
                  </span>
                  <span>
                    Due <b>{currencyCode} {guest.due.toFixed(2)}</b>
                  </span>
                </div>
                {split.status !== 'draft' && guest.paid > 0 && (
                  <button
                    className="subtle-action"
                    type="button"
                    disabled={receipt.isPending}
                    onClick={() => receipt.mutate(guest.id)}
                  >
                    {receipt.isPending ? 'Preparing receipt…' : 'Record guest receipt'}
                  </button>
                )}
                {split.status === 'finalized' && guest.due > 0 && (
                  <div className="form-grid">
                    <label>
                      Payment method
                      <select
                        value={methods[guest.id] ?? 'Cash'}
                        onChange={event =>
                          setMethods(current => ({
                            ...current,
                            [guest.id]: event.target.value as BillSplitPaymentRequest['method'],
                          }))
                        }
                      >
                        <option value="Cash">Cash</option>
                        <option value="Card">Card</option>
                        <option value="Upi">UPI</option>
                      </select>
                    </label>
                    <label>
                      Amount (optional)
                      <input
                        type="number"
                        min="0.01"
                        max={guest.due}
                        step="0.01"
                        placeholder={'Full due ' + guest.due.toFixed(2)}
                        value={amounts[guest.id] ?? ''}
                        onChange={event =>
                          setAmounts(current => ({
                            ...current,
                            [guest.id]: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <button
                      className="subtle-action"
                      type="button"
                      disabled={payment.isPending}
                      onClick={() => pay(guest)}
                    >
                      {payment.isPending
                        ? 'Processing…'
                        : 'Collect guest payment'}
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
          <div className="cart-total">
            <span>Allocated total</span>
            <b>{currencyCode} {split.total.toFixed(2)}</b>
          </div>
          {split.status === 'finalized' && split.participants.every(guest => guest.paid === 0) && (
            <button
              className="subtle-action"
              type="button"
              disabled={reopen.isPending}
              onClick={() => reopen.mutate()}
            >
              {reopen.isPending ? 'Reopening…' : 'Reopen guest allocations'}
            </button>
          )}
          <button
            className="subtle-action"
            type="button"
            disabled={payment.isPending}
            onClick={() => void refresh()}
          >
            Refresh guest balances
          </button>
          {lastReceipt && (
            <section className="feature-panel waiter-guest-receipt-print" aria-label="Guest receipt">
              <div className="feature-panel-heading">
                <div>
                  <h3>Guest receipt · {lastReceipt.orderNumber}</h3>
                  <p>{lastReceipt.guestName} · {lastReceipt.seatLabel || 'No seat label'} · Receipt #{lastReceipt.printNumber}</p>
                </div>
                <span className="status-pill">{lastReceipt.paymentStatus.replace('_', ' ')}</span>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Item</th><th>Qty</th><th>Subtotal</th><th>Tax</th><th>Total</th></tr></thead>
                  <tbody>
                    {lastReceipt.lines.map(line => (
                      <tr key={line.id}>
                        <td><b>{line.productName}</b><small>{line.sku}</small></td>
                        <td>{line.quantity}</td>
                        <td>{lastReceipt.currencyCode} {line.subtotal.toFixed(2)}</td>
                        <td>{lastReceipt.currencyCode} {line.tax.toFixed(2)}</td>
                        <td>{lastReceipt.currencyCode} {line.total.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="bill-split-amounts">
                <span>Subtotal <b>{lastReceipt.currencyCode} {lastReceipt.subtotal.toFixed(2)}</b></span>
                <span>Tax <b>{lastReceipt.currencyCode} {lastReceipt.tax.toFixed(2)}</b></span>
                <span>Total <b>{lastReceipt.currencyCode} {lastReceipt.total.toFixed(2)}</b></span>
                <span>Paid <b>{lastReceipt.currencyCode} {lastReceipt.paid.toFixed(2)}</b></span>
                <span>Due <b>{lastReceipt.currencyCode} {lastReceipt.due.toFixed(2)}</b></span>
              </div>
              <p className="form-message">Receipt event saved to the audit history at {new Date(lastReceipt.printedAtUtc).toLocaleString()}.</p>
              <button className="subtle-action" type="button" onClick={() => window.print()}>Print receipt</button>
            </section>
          )}
        </>
      )}
      {message && (
        <p className="form-message" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
