import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { InventoryOperationsPage } from '../../features/operations/pages/InventoryOperationsPage';
import { ProcurementPage } from '../../features/operations/pages/ProcurementPage';
import { AccountsPayablePage } from '../../features/operations/pages/AccountsPayablePage';
import { AccountingPage } from '../../features/operations/pages/AccountingPage';
import { OperationsPulsePage } from '../../features/operations/pages/OperationsPulsePage';
import { BankReconciliationPage } from '../../features/operations/pages/BankReconciliationPage';
import { PaymentSettlementsPage } from '../../features/operations/pages/PaymentSettlementsPage';
import { OperationsShiftsPage } from '../../features/operations/pages/OperationsShiftsPage';
export default function OperationsApp() {
  return <AppFrame app={currentApp} renderModule={(id) => {
    if (id === 'pulse') return <OperationsPulsePage />;
    if (id === 'shifts') return <OperationsShiftsPage />;
    if (id === 'stock') return <InventoryOperationsPage />;
    if (id === 'procurement') return <ProcurementPage />;
    if (id === 'accounts-payable') return <AccountsPayablePage />;
    if (id === 'accounting') return <AccountingPage />;
    if (id === 'bank-reconciliation') return <BankReconciliationPage />;
    if (id === 'payment-settlements') return <PaymentSettlementsPage />;
    return null;
  }} />;
}
