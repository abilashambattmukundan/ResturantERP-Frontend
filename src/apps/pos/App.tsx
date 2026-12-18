import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { PosRegisterPage } from '../../features/pos/pages/PosRegisterPage';
import { PosActiveOrdersPage } from '../../features/pos/pages/PosActiveOrdersPage';
export default function PosApp() {
  return <AppFrame app={currentApp} renderModule={(id) => id === 'register' || id === 'payments' ? <PosRegisterPage /> : id === 'orders' ? <PosActiveOrdersPage /> : null} />;
}
