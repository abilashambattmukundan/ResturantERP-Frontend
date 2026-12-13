import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { WaiterOrderPage } from '../../features/waiter/pages/WaiterOrderPage';
export default function WaiterApp() {
  return <AppFrame app={currentApp} renderModule={(id) => id === 'take-order' || id === 'floor' ? <WaiterOrderPage /> : null} />;
}
