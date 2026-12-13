import { OrderEntryWorkspace } from '../../../shared/components/OrderEntryWorkspace';
import { waiterService } from '../services/waiter-api';
export function WaiterOrderPage() {
  return <OrderEntryWorkspace mode="waiter" resolveTableQr={waiterService.resolveTableQr} />;
}