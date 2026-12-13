import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { TokenDisplayPage } from '../../features/token-display/pages/TokenDisplayPage';
export default function TokenDisplayApp() {
  return <AppFrame app={currentApp} renderModule={(id) => id === 'preparing' || id === 'ready' ? <TokenDisplayPage /> : null} />;
}
