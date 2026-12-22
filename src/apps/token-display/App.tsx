import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { TokenDisplayPage } from '../../features/token-display/pages/TokenDisplayPage';
import { TokenDisplaySettingsPage } from '../../features/token-display/pages/TokenDisplaySettingsPage';
export default function TokenDisplayApp() {
  return <AppFrame app={currentApp} renderModule={(id) => id === 'preparing' || id === 'ready' ? <TokenDisplayPage /> : id === 'settings' ? <TokenDisplaySettingsPage /> : null} />;
}
