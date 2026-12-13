import { useCurrentBranchId } from '../lib/use-branch';
import { useCurrentBranchId } from '../lib/use-branch';
import { useQuery } from '@tanstack/react-query';
import { hrmsService } from '../lib/services/restaurant';
import { apiErrorMessage } from '../lib/api';
import { Users, UserCheck, Clock3, UserX, CalendarDays, Wallet } from 'lucide-react';
export function HrmsDashboardPage(){
 const branchId=useCurrentBranchId();
 const overview=useQuery({queryKey:['hrms','overview',branchId],queryFn:()=>hrmsService.overview(branchId),enabled:Boolean(branchId)});
 const data=(overview.data??{}) as {activeEmployees?:number|null;presentToday?:number|null;lateToday?:number|null;absentToday?:number|null;pendingLeaveRequests?:number|null;payroll?:{year:number;month:number;status:string;netTotal:number}|null};
 const cards=[['Active employees',data.activeEmployees,Users],['Present today',data.presentToday,UserCheck],['Late today',data.lateToday,Clock3],['Absent today',data.absentToday,UserX],['Pending leave',data.pendingLeaveRequests,CalendarDays]];
 if(!branchId)return <div className="feature-page"><h1>People operations</h1><div className="notice">Select a branch with HRMS entitlement to load its workforce workspace.</div></div>;
 return <div className="dashboard-page hrms-dashboard"><div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/>PEOPLE & PAYROLL OPERATIONS</div><h1>Workforce command<span className="title-spark">✦</span></h1><p className="welcome-copy">Employee lifecycle, time, leave and payroll in a separate HR workspace.</p></div><span className="workspace-chip"><span className="pulse-dot"/>HRMS WORKSPACE</span></div>
 {overview.isError&&<div className="error-state">{apiErrorMessage(overview.error)}</div>}
 <section className="hrms-banner"><div><span>PEOPLE INTELLIGENCE</span><h2>Care for your people.<br/><em>Keep every shift in rhythm.</em></h2><p>Live branch information is returned from the HRMS service. Sensitive payroll values are shown only when the backend authorizes them.</p></div><div className="hrms-orbit"><Users size={46}/></div></section>
 <div className="metric-grid">{cards.map(([label,value,Icon])=><article className="metric-card" key={String(label)}><div className="metric-top"><span>{label}</span><span className="metric-icon"><Icon size={17}/></span></div><strong>{overview.isLoading?'…':value??'—'}</strong><small>Current branch data</small></article>)}</div>
 <section className="feature-panel payroll-highlight"><div className="feature-panel-heading"><div><h2>Latest payroll run</h2><p>Payroll data appears only for users with effective payroll permission.</p></div><span className="metric-icon"><Wallet size={17}/></span></div>{data.payroll?<div className="payroll-summary"><strong>{new Date(data.payroll.year,data.payroll.month-1).toLocaleString(undefined,{month:'long',year:'numeric'})}</strong><span>{data.payroll.status}</span><b>{new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(data.payroll.netTotal)}</b></div>:<div className="empty-state">No payroll summary is available for this role or branch.</div>}</section>
 <section className="feature-panel"><div className="feature-panel-heading"><div><h2>People workspace</h2><p>Use the HRMS navigation to manage employee lifecycle and workforce administration.</p></div></div><div className="hrms-shortcuts"><div><Users/><b>Employee directory</b><small>Registration, profile, status and identity linking</small></div><div><Clock3/><b>Attendance & shifts</b><small>Punches, late, early, absent and overtime</small></div><div><CalendarDays/><b>Leave management</b><small>Requests, balances and approvals</small></div><div><Wallet/><b>Payroll</b><small>Salary structures, runs, payslips and payouts</small></div></div></section>
 </div>;
}
