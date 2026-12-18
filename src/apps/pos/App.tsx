import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { PosRegisterPage } from '../../features/pos/pages/PosRegisterPage';
export default function PosApp() {
  return <AppFrame app={currentApp} renderModule={(id) => id === 'register' || id === 'payments' || id === 'cash-sessions' ? <PosRegisterPage /> : null} />;
}
