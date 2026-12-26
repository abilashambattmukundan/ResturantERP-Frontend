import { useParams } from 'react-router-dom';
import type { AppDefinition } from '../config/apps';
import { resolveModuleRouteTarget } from '../config/module-routes';
import { GenericModulePage } from '../shared/components/GenericModulePage';

import { ManagementOverviewPage } from '../features/management/pages/ManagementOverviewPage';
import { OrganizationOverviewPage } from '../features/management/pages/OrganizationOverviewPage';
import { BranchManagementPage } from '../features/management/pages/BranchManagementPage';
import { IdentityUsersPage } from '../features/management/pages/IdentityUsersPage';
import { ApplicationLicensingPage } from '../features/management/pages/ApplicationLicensingPage';
import { ProductCatalogPage } from '../features/management/pages/ProductCatalogPage';
import { DiningConfigurationPage } from '../features/management/pages/DiningConfigurationPage';
import { ManagementInventoryPage } from '../features/management/pages/ManagementInventoryPage';
import { ManagementOrdersPage } from '../features/management/pages/ManagementOrdersPage';
import { ManagementPaymentsPage } from '../features/management/pages/ManagementPaymentsPage';
import { ManagementReportsPage } from '../features/management/pages/ManagementReportsPage';

import { PosRegisterPage } from '../features/pos/pages/PosRegisterPage';
import { PosActiveOrdersPage } from '../features/pos/pages/PosActiveOrdersPage';
import { PosReceiptsPage } from '../features/pos/pages/PosReceiptsPage';
import { PosCashSessionsPage } from '../features/pos/pages/PosCashSessionsPage';

import { WaiterFloorPage } from '../features/waiter/pages/WaiterFloorPage';
import { WaiterOrderPage } from '../features/waiter/pages/WaiterOrderPage';
import { WaiterGuestRequestsPage } from '../features/waiter/pages/WaiterGuestRequestsPage';

import { KitchenBoardPage } from '../features/kitchen/pages/KitchenBoardPage';
import { TokenDisplayPage } from '../features/token-display/pages/TokenDisplayPage';
import { TokenDisplaySettingsPage } from '../features/token-display/pages/TokenDisplaySettingsPage';

import { OperationsPulsePage } from '../features/operations/pages/OperationsPulsePage';
import { OperationsShiftsPage } from '../features/operations/pages/OperationsShiftsPage';
import { ProcurementPage } from '../features/operations/pages/ProcurementPage';
import { InventoryOperationsPage } from '../features/operations/pages/InventoryOperationsPage';
import { AccountsPayablePage } from '../features/operations/pages/AccountsPayablePage';
import { AccountingPage } from '../features/operations/pages/AccountingPage';
import { BankReconciliationPage } from '../features/operations/pages/BankReconciliationPage';
import { PaymentSettlementsPage } from '../features/operations/pages/PaymentSettlementsPage';

import { HrmsDashboardPage } from '../features/hrms/pages/HrmsDashboardPage';
import { HrmsEmployeesPage } from '../features/hrms/pages/HrmsEmployeesPage';
import { HrmsAttendancePage } from '../features/hrms/pages/HrmsAttendancePage';
import { HrmsLeavePage } from '../features/hrms/pages/HrmsLeavePage';
import { HrmsManpowerPage } from '../features/hrms/pages/HrmsManpowerPage';
import { HrmsRecruitmentPage } from '../features/hrms/pages/HrmsRecruitmentPage';
import { HrmsShiftPage } from '../features/hrms/pages/HrmsShiftPage';
import { HrmsPayrollPage } from '../features/hrms/pages/HrmsPayrollPage';
import { HrmsPayoutsPage } from '../features/hrms/pages/HrmsPayoutsPage';

export function ModulePage({ app }: { app: AppDefinition }) {
  const { moduleId } = useParams();
  const module = app.modules.find(item => item.id === moduleId);

  if (!module || !moduleId) {
    return <div className="feature-panel"><h2>Module not found</h2></div>;
  }

  const target = resolveModuleRouteTarget(app.code, moduleId);

  switch (target) {
    case 'management-overview': return <ManagementOverviewPage />;
    case 'organization-overview': return <OrganizationOverviewPage />;
    case 'branch-management': return <BranchManagementPage />;
    case 'identity-users': return <IdentityUsersPage />;
    case 'application-licensing': return <ApplicationLicensingPage />;
    case 'product-catalogue': return <ProductCatalogPage />;
    case 'dining-configuration': return <DiningConfigurationPage />;
    case 'management-inventory': return <ManagementInventoryPage />;
    case 'management-orders': return <ManagementOrdersPage />;
    case 'management-payments': return <ManagementPaymentsPage />;
    case 'management-reports': return <ManagementReportsPage />;

    case 'pos-register': return <PosRegisterPage />;
    case 'pos-active-orders': return <PosActiveOrdersPage />;
    case 'pos-payments': return <PosActiveOrdersPage view="payments" />;
    case 'pos-receipts': return <PosReceiptsPage />;
    case 'pos-cash-sessions': return <PosCashSessionsPage />;

    case 'waiter-floor': return <WaiterFloorPage />;
    case 'waiter-order': return <WaiterOrderPage />;
    case 'waiter-guest-requests': return <WaiterGuestRequestsPage />;

    case 'kitchen-queue': return <KitchenBoardPage view="queue" />;
    case 'kitchen-completed': return <KitchenBoardPage view="completed" />;
    case 'kitchen-stations': return <KitchenBoardPage view="stations" />;

    case 'token-display': return <TokenDisplayPage />;
    case 'token-display-settings': return <TokenDisplaySettingsPage />;

    case 'operations-pulse': return <OperationsPulsePage />;
    case 'operations-shifts': return <OperationsShiftsPage />;
    case 'operations-procurement': return <ProcurementPage />;
    case 'operations-inventory': return <InventoryOperationsPage />;
    case 'operations-accounts-payable': return <AccountsPayablePage />;
    case 'operations-accounting': return <AccountingPage />;
    case 'operations-bank-reconciliation': return <BankReconciliationPage />;
    case 'operations-payment-settlements': return <PaymentSettlementsPage />;

    case 'hrms-overview': return <HrmsDashboardPage />;
    case 'hrms-employees': return <HrmsEmployeesPage />;
    case 'hrms-attendance': return <HrmsAttendancePage />;
    case 'hrms-leave': return <HrmsLeavePage />;
    case 'hrms-manpower': return <HrmsManpowerPage />;
    case 'hrms-recruitment': return <HrmsRecruitmentPage />;
    case 'hrms-shifts': return <HrmsShiftPage />;
    case 'hrms-payroll': return <HrmsPayrollPage />;
    case 'hrms-payouts': return <HrmsPayoutsPage />;

    default:
      return <GenericModulePage app={app} module={module} />;
  }
}
