import { OrderEntryWorkspace } from '../../../shared/components/OrderEntryWorkspace';
import { CashierSessionPanel } from '../components/CashierSessionPanel';
import { PosRefundPanel } from '../components/PosRefundPanel';
import { useCurrentBranchId } from '../../../lib/use-branch';
import { posOrderService } from '../services/pos-api';
import type { PaymentRequest } from '../../../shared/components/OrderEntryWorkspace';

export function PosRegisterPage() {
  const branchId = useCurrentBranchId();
  const startPayment = (orderId: string, request: PaymentRequest) => {
    if (!branchId) {
      throw new Error('Select an authorized branch before accepting payment.');
    }
    return posOrderService.startPosPayment(branchId, orderId, request);
  };

  return (
    <>
      <CashierSessionPanel />
      <OrderEntryWorkspace mode="pos" startPayment={startPayment} paymentActions={order => <PosRefundPanel branchId={branchId} payments={order.payments ?? []} />} />
    </>
  );
}
