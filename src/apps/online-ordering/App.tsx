import { Route, Routes } from 'react-router-dom';
import { OnlineOrderingPage } from '../../features/online-ordering/pages/OnlineOrderingPage';
import { GuestServiceRequestPage } from '../../features/online-ordering/pages/GuestServiceRequestPage';

export default function OnlineOrderingApp() {
  return (
    <Routes>
      <Route path="/guest-request" element={<GuestServiceRequestPage />} />
      <Route path="*" element={<OnlineOrderingPage />} />
    </Routes>
  );
}
