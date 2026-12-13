import { OrderEntryWorkspace } from '../../../shared/components/OrderEntryWorkspace';
import { CashierSessionPanel } from '../components/CashierSessionPanel';

export function PosRegisterPage() {
  return <>
    <CashierSessionPanel />
    <OrderEntryWorkspace mode="pos" />
  </>;
}
