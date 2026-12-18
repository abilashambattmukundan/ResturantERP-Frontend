import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { PosRegisterPage } from '../../features/pos/pages/PosRegisterPage';
import { PosActiveOrdersPage } from '../../features/pos/pages/PosActiveOrdersPage';
import { PosReceiptsPage } from '../../features/pos/pages/PosReceiptsPage';

export default function PosApp() {
  return <AppFrame app={currentApp} renderModule={(id) => {
    if (id === 'register' || id === 'payments' || id === 'cash-sessions') return <PosRegisterPage />;
    if (id === 'orders') return <PosActiveOrdersPage />;
    if (id === 'receipts') return <PosReceiptsPage />;
    return null;
  }} />;
}
