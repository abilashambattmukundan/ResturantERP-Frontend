import { useState } from 'react';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { OrderEntryWorkspace, type OrderEntryResult } from '../../../shared/components/OrderEntryWorkspace';
import { waiterService } from '../services/waiter-api';
import { WaiterBillSplitPanel } from '../components/WaiterBillSplitPanel';

export function WaiterOrderPage() {
  const branchId = useCurrentBranchId();
  const [createdOrder, setCreatedOrder] = useState<OrderEntryResult | null>(null);
  return <>
    <OrderEntryWorkspace
      mode="waiter"
      resolveTableQr={waiterService.resolveTableQr}
      onOrderCreated={setCreatedOrder}
    />
    {createdOrder && createdOrder.items && <div className="feature-page">
      <WaiterBillSplitPanel
        branchId={branchId}
        orderId={createdOrder.id}
        orderNumber={createdOrder.orderNumber}
        currencyCode={createdOrder.currencyCode}
        items={createdOrder.items}
        customerName={createdOrder.customerName}
        customerPhone={createdOrder.customerPhone}
      />
    </div>}
  </>;
}
