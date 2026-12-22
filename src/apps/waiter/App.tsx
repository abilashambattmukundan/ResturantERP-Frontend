import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { WaiterOrderPage } from '../../features/waiter/pages/WaiterOrderPage';
import { WaiterFloorPage } from '../../features/waiter/pages/WaiterFloorPage';
import { WaiterGuestRequestsPage } from '../../features/waiter/pages/WaiterGuestRequestsPage';

export default function WaiterApp() {
  return (
    <AppFrame
      app={currentApp}
      renderModule={(id) =>
        id === 'take-order' ? <WaiterOrderPage />
          : id === 'floor' || id === 'tables' ? <WaiterFloorPage />
            : id === 'requests' ? <WaiterGuestRequestsPage />
              : null
      }
    />
  );
}
