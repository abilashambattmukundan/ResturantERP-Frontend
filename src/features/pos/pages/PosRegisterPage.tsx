import { OrderEntryWorkspace } from '../../../shared/components/OrderEntryWorkspace';
import { CashierSessionPanel } from '../components/CashierSessionPanel';
import { PosDiscountPolicyPanel } from '../components/PosDiscountPolicyPanel';
import { PosOrderDiscountPanel } from '../components/PosOrderDiscountPanel';

export function PosRegisterPage() {
  return <>
    <CashierSessionPanel />
    <OrderEntryWorkspace mode="pos" />
    <PosDiscountPolicyPanel />
    <PosOrderDiscountPanel />
  </>;
}
