import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { IdentityUsersPage } from '../../features/management/pages/IdentityUsersPage';
import { ProductCatalogPage } from '../../features/management/pages/ProductCatalogPage';
import { DiningConfigurationPage } from '../../features/management/pages/DiningConfigurationPage';
import { ApplicationLicensingPage } from '../../features/management/pages/ApplicationLicensingPage';
import { BranchManagementPage } from '../../features/management/pages/BranchManagementPage';
export default function ManagementApp() {
  return <AppFrame app={currentApp} renderModule={(id) => {
    if (id === 'users') return <IdentityUsersPage />;
    if (id === 'branches') return <BranchManagementPage />;
    if (id === 'catalogue') return <ProductCatalogPage />;
    if (id === 'dining') return <DiningConfigurationPage />;
    if (id === 'applications' || id === 'subscriptions') return <ApplicationLicensingPage />;
    return null;
  }} />;
}
