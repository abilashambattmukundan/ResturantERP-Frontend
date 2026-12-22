import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { KitchenBoardPage } from '../../features/kitchen/pages/KitchenBoardPage';
export default function KitchenApp() {
  return <AppFrame app={currentApp} renderModule={(id) => id === 'queue' || id === 'completed' || id === 'stations' ? <KitchenBoardPage /> : null} />;
}
