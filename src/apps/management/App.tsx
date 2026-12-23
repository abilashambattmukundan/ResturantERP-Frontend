import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { IdentityUsersPage } from '../../features/management/pages/IdentityUsersPage';
import { ProductCatalogPage } from '../../features/management/pages/ProductCatalogPage';
import { DiningConfigurationPage } from '../../features/management/pages/DiningConfigurationPage';
import { ApplicationLicensingPage } from '../../features/management/pages/ApplicationLicensingPage';
import { BranchManagementPage } from '../../features/management/pages/BranchManagementPage';
import { OrganizationOverviewPage } from '../../features/management/pages/OrganizationOverviewPage';
import { ManagementOverviewPage } from '../../features/management/pages/ManagementOverviewPage';
import { ManagementReportsPage } from '../../features/management/pages/ManagementReportsPage';
import { ManagementInventoryPage } from '../../features/management/pages/ManagementInventoryPage';
import { ManagementOrdersPage } from '../../features/management/pages/ManagementOrdersPage';
import { ManagementPaymentsPage } from '../../features/management/pages/ManagementPaymentsPage';
export default function ManagementApp() {
  return <AppFrame app={currentApp} dashboard={<ManagementOverviewPage />} renderModule={(id) => {
    if (id === 'organizations') return <OrganizationOverviewPage />;
    if (id === 'users') return <IdentityUsersPage />;
    if (id === 'branches') return <BranchManagementPage />;
    if (id === 'catalogue') return <ProductCatalogPage />;
    if (id === 'dining') return <DiningConfigurationPage />;
    if (id === 'reports') return <ManagementReportsPage />;
    if (id === 'inventory') return <ManagementInventoryPage />;
    if (id === 'orders') return <ManagementOrdersPage />;
    if (id === 'payments') return <ManagementPaymentsPage />;
    if (id === 'applications' || id === 'subscriptions') return <ApplicationLicensingPage />;
    return null;
  }} />;
}
