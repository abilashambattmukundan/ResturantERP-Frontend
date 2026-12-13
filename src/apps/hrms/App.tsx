import { currentApp } from '../../config/apps';
import { AppFrame } from '../../shared/components/AppFrame';
import { HrmsDashboardPage } from '../../features/hrms/pages/HrmsDashboardPage';
import { HrmsEmployeesPage } from '../../features/hrms/pages/HrmsEmployeesPage';
import { HrmsAttendancePage } from '../../features/hrms/pages/HrmsAttendancePage';
import { HrmsLeavePage } from '../../features/hrms/pages/HrmsLeavePage';
import { HrmsShiftPage } from '../../features/hrms/pages/HrmsShiftPage';
import { HrmsRecruitmentPage } from '../../features/hrms/pages/HrmsRecruitmentPage';
import { HrmsManpowerPage } from '../../features/hrms/pages/HrmsManpowerPage';
import { HrmsPayrollPage } from '../../features/hrms/pages/HrmsPayrollPage';
import { HrmsPayoutsPage } from '../../features/hrms/pages/HrmsPayoutsPage';
export default function HrmsApp() {
  return <AppFrame app={currentApp} renderModule={(id) => {
    if (id === 'overview') return <HrmsDashboardPage />;
    if (id === 'employees') return <HrmsEmployeesPage />;
    if (id === 'attendance') return <HrmsAttendancePage />;
    if (id === 'leave') return <HrmsLeavePage />;
    if (id === 'shifts') return <HrmsShiftPage />;
    if (id === 'recruitment') return <HrmsRecruitmentPage />;
    if (id === 'manpower') return <HrmsManpowerPage />;
    if (id === 'payroll') return <HrmsPayrollPage />;
    if (id === 'payouts') return <HrmsPayoutsPage />;
    return null;
  }} />;
}
