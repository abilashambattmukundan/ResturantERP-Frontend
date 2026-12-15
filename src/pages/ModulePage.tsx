import { Link, useParams } from 'react-router-dom';
import type { AppDefinition } from '../config/apps';
import { ArrowLeft, Construction, ShieldCheck } from 'lucide-react';
import { IdentityUsersPage } from '../features/management/pages/IdentityUsersPage';
import { ProductCatalogPage } from '../features/management/pages/ProductCatalogPage';
import { DiningConfigurationPage } from '../features/management/pages/DiningConfigurationPage';
import { HrmsEmployeesPage } from '../features/hrms/pages/HrmsEmployeesPage';
import { HrmsAttendancePage } from '../features/hrms/pages/HrmsAttendancePage';
import { HrmsPayrollPage } from '../features/hrms/pages/HrmsPayrollPage';
import { KitchenBoardPage } from '../features/kitchen/pages/KitchenBoardPage';
import { PosRegisterPage } from '../features/pos/pages/PosRegisterPage';
import { WaiterOrderPage } from '../features/waiter/pages/WaiterOrderPage';
import { TokenDisplayPage } from '../features/token-display/pages/TokenDisplayPage';
import { InventoryOperationsPage } from '../features/operations/pages/InventoryOperationsPage';
import { ProcurementPage } from '../features/operations/pages/ProcurementPage';
import { AccountsPayablePage } from '../features/operations/pages/AccountsPayablePage';
import { AccountingPage } from '../features/operations/pages/AccountingPage';
import { ApplicationLicensingPage } from '../features/management/pages/ApplicationLicensingPage';
import { BranchManagementPage } from '../features/management/pages/BranchManagementPage';
import { HrmsLeavePage } from '../features/hrms/pages/HrmsLeavePage';
import { HrmsShiftPage } from '../features/hrms/pages/HrmsShiftPage';
import { HrmsRecruitmentPage } from '../features/hrms/pages/HrmsRecruitmentPage';
import { HrmsManpowerPage } from '../features/hrms/pages/HrmsManpowerPage';
import { HrmsPayoutsPage } from '../features/hrms/pages/HrmsPayoutsPage';

export function ModulePage({ app }: { app: AppDefinition }) {
  const { moduleId } = useParams();
  const module = app.modules.find((item) => item.id === moduleId);
  if (!module) return <section className="work-panel"><h2>Module not found</h2><Link to="/">Return to workspace</Link></section>;
  if (app.code === 'management' && moduleId === 'users') return <IdentityUsersPage />;
  if (app.code === 'management' && moduleId === 'branches') return <BranchManagementPage />;
  if (app.code === 'management' && moduleId === 'catalogue') return <ProductCatalogPage />;
  if (app.code === 'management' && moduleId === 'dining') return <DiningConfigurationPage />;
  if (app.code === 'management' && (moduleId === 'applications' || moduleId === 'subscriptions')) return <ApplicationLicensingPage />;
  if (app.code === 'hrms' && moduleId === 'employees') return <HrmsEmployeesPage />;
  if (app.code === 'hrms' && moduleId === 'attendance') return <HrmsAttendancePage />;
  if (app.code === 'hrms' && moduleId === 'leave') return <HrmsLeavePage />;
  if (app.code === 'hrms' && moduleId === 'shifts') return <HrmsShiftPage />;
  if (app.code === 'hrms' && moduleId === 'recruitment') return <HrmsRecruitmentPage />;
  if (app.code === 'hrms' && moduleId === 'manpower') return <HrmsManpowerPage />;
  if (app.code === 'hrms' && moduleId === 'payroll') return <HrmsPayrollPage />;
  if (app.code === 'hrms' && moduleId === 'payouts') return <HrmsPayoutsPage />;
  if (app.code === 'kitchen' && (moduleId === 'queue' || moduleId === 'completed')) return <KitchenBoardPage />;
  if (app.code === 'pos' && moduleId === 'register') return <PosRegisterPage />;
  if (app.code === 'waiter' && (moduleId === 'take-order' || moduleId === 'floor')) return <WaiterOrderPage />;
  if (app.code === 'token-display' && (moduleId === 'preparing' || moduleId === 'ready')) return <TokenDisplayPage />;
  if (app.code === 'operations' && moduleId === 'stock') return <InventoryOperationsPage />;
  if (app.code === 'operations' && moduleId === 'procurement') return <ProcurementPage />;
  if (app.code === 'operations' && moduleId === 'accounts-payable') return <AccountsPayablePage />;
  if (app.code === 'operations' && moduleId === 'accounting') return <AccountingPage />;
  return (
    <div>
      <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" />{module.group.toUpperCase()}</div><h1>{module.label}</h1><p>{module.description}</p></div><span className="status-pill">Implementation in progress</span></div>
      <div className="notice">This module becomes operational only after its real backend routes, DTOs, authorization and app entitlement have been verified.</div>
      <section className="work-panel"><div className="panel-icon"><Construction size={20} /></div><h2>{module.label} workspace</h2><p>The feature-specific UI and workflows are being built against the RestaurantERP backend contract. This page intentionally avoids fabricated data and simulated successful transactions.</p><div className="panel-meta"><span><ShieldCheck size={14} /> Security model: <b>server-authoritative</b></span><span>App: <b>{app.code}</b></span></div><p><Link to="/"><ArrowLeft size={13} /> Back to overview</Link></p></section>
    </div>
  );
}
