import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { WaiterOrderPage } from '../../features/waiter/pages/WaiterOrderPage';
import { WaiterFloorPage } from '../../features/waiter/pages/WaiterFloorPage';
export default function WaiterApp() {
  return <AppFrame app={currentApp} renderModule={(id) => id === 'take-order' ? <WaiterOrderPage /> : id === 'floor' || id === 'tables' ? <WaiterFloorPage /> : null} />;
}
