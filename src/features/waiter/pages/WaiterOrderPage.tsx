import { useState } from 'react';
import { apiErrorMessage } from '../../../lib/api';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { WaiterBillSplitPanel } from '../components/WaiterBillSplitPanel';
import { billSplitApi } from '../services/bill-split-api';
import type { BillSplit } from '../types/bill-split';
import {
  OrderEntryWorkspace,
  type OrderEntryResult,
} from '../../../shared/components/OrderEntryWorkspace';
import { orderEntryService } from '../../../shared/services/order-entry-api';

export function WaiterOrderPage() {
  const branchId = useCurrentBranchId();
  const [createdOrder, setCreatedOrder] = useState<OrderEntryResult | null>(null);
  const [restoredOrder, setRestoredOrder] = useState<OrderEntryResult | null>(null);
  const [restoredSplit, setRestoredSplit] = useState<BillSplit | null>(null);
  const [orderId, setOrderId] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState('');

  const restoreExistingSplit = async () => {
    const requestedOrderId = orderId.trim();
    if (!requestedOrderId || !branchId) return;

    setIsRestoring(true);
    setRestoreMessage('');
    try {
      const order = (await orderEntryService.get(
        requestedOrderId,
      )) as OrderEntryResult;
      const split = await billSplitApi.get(branchId, order.id);

      setCreatedOrder(null);
      setRestoredOrder(order);
      setRestoredSplit(split);
      setRestoreMessage('Existing guest bill restored from the server.');
    } catch (error) {
      setRestoreMessage(apiErrorMessage(error));
      setRestoredOrder(null);
      setRestoredSplit(null);
    } finally {
      setIsRestoring(false);
    }
  };

  const activeOrder = restoredOrder ?? createdOrder;

  return (
    <>
      <OrderEntryWorkspace
        mode="waiter"
        resolveTableQr={undefined}
        onOrderCreated={order => {
          setRestoredOrder(null);
          setRestoredSplit(null);
          setRestoreMessage('');
          setCreatedOrder(order);
        }}
      />

      <section className="feature-page">
        <div className="feature-panel">
          <div className="feature-panel-heading">
            <div>
              <h2>Recover an existing guest bill</h2>
              <p>
                Enter the order ID to reload its server-saved guest allocations
                and payment balances after a page refresh or device change.
              </p>
            </div>
          </div>
          <div className="action-row">
            <input
              aria-label="Order ID"
              value={orderId}
              onChange={event => setOrderId(event.target.value)}
              placeholder="Order ID"
              autoComplete="off"
            />
            <button
              className="primary-action"
              type="button"
              disabled={!orderId.trim() || isRestoring || !branchId}
              onClick={() => void restoreExistingSplit()}
            >
              {isRestoring ? 'Restoring…' : 'Restore guest bill'}
            </button>
          </div>
          {restoreMessage && (
            <p className="form-message" role="status">
              {restoreMessage}
            </p>
          )}
        </div>
      </section>

      {activeOrder && activeOrder.items && (
        <div className="feature-page">
          <WaiterBillSplitPanel
            key={activeOrder.id}
            branchId={branchId}
            orderId={activeOrder.id}
            orderNumber={activeOrder.orderNumber}
            currencyCode={activeOrder.currencyCode}
            items={activeOrder.items}
            customerName={activeOrder.customerName}
            customerPhone={activeOrder.customerPhone}
            initialSplit={restoredSplit}
          />
        </div>
      )}
    </>
  );
}
