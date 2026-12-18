import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { PosRegisterPage } from '../../features/pos/pages/PosRegisterPage';
import { PosOrdersPage } from '../../features/pos/pages/PosOrdersPage';
export default function PosApp() {
  return <AppFrame app={currentApp} renderModule={(id) => {
    if (id === 'register' || id === 'payments' || id === 'cash-sessions') return <PosRegisterPage />;
    if (id === 'orders') return <PosOrdersPage mode="orders" />;
    if (id === 'receipts') return <PosOrdersPage mode="receipts" />;
    return null;
  }} />;
}
