import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { PosRegisterPage } from '../../features/pos/pages/PosRegisterPage';
import { PosOrderListPage } from '../../features/pos/pages/PosOrderListPage';

export default function PosApp() {
  return <AppFrame app={currentApp} renderModule={(id) => {
    if (id === 'register' || id === 'payments' || id === 'cash-sessions') return <PosRegisterPage />;
    if (id === 'orders') return <PosOrderListPage mode="active" />;
    if (id === 'receipts') return <PosOrderListPage mode="receipts" />;
    return null;
  }} />;
}