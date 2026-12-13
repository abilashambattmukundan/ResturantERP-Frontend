import { useCurrentBranchId } from '../lib/use-branch';
import { useCurrentBranchId } from '../lib/use-branch';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hrmsAdminService, hrmsService } from '../lib/services/restaurant';
import { apiErrorMessage } from '../lib/api';
type PayrollRun={id:string;year:number;month:number;status:string;grossTotal?:number;deductionsTotal?:number;netTotal?:number;createdAtUtc?:string};
export function HrmsPayrollPage(){
 const qc=useQueryClient();const branchId=useCurrentBranchId();const [year,setYear]=useState(String(new Date().getFullYear()));const [month,setMonth]=useState(String(new Date().getMonth()+1));const [error,setError]=useState('');
 const runs=useQuery({queryKey:['hrms','payroll-runs',branchId],queryFn:()=>hrmsService.payroll(branchId),enabled:Boolean(branchId)});
 const refresh=()=>qc.invalidateQueries({queryKey:['hrms','payroll-runs',branchId]});
 const create=useMutation({mutationFn:()=>hrmsAdminService.createPayrollRun(branchId,Number(year),Number(month)),onSuccess:refresh,onError:e=>setError(apiErrorMessage(e))});
 const calculate=useMutation({mutationFn:(id:string)=>hrmsAdminService.calculatePayroll(branchId,id),onSuccess:refresh,onError:e=>setError(apiErrorMessage(e))});
 const approve=useMutation({mutationFn:(id:string)=>hrmsAdminService.approvePayroll(branchId,id),onSuccess:refresh,onError:e=>setError(apiErrorMessage(e))});
 const items=(runs.data??[]) as PayrollRun[];
 if(!branchId)return <div className="feature-page"><h1>Payroll</h1><div className="notice">Select an HRMS-enabled branch first.</div></div>;
 return <div className="feature-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>PAYROLL OPERATIONS</div><h1>Payroll runs</h1><p>Build, calculate and approve monthly payroll with backend-controlled permissions.</p></div><span className="status-pill">Payroll capability</span></div>
 {error&&<p className="error-text" role="alert">{error}</p>}
 <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Create payroll period</h2><p>Salary structures, attendance, overtime and leave are snapshotted by the payroll calculation.</p></div></div><div className="form-grid"><label>Year<input type="number" min="2020" max="2100" value={year} onChange={e=>setYear(e.target.value)}/></label><label>Month<select value={month} onChange={e=>setMonth(e.target.value)}>{Array.from({length:12},(_,i)=>i+1).map(m=><option key={m} value={m}>{new Date(2026,m-1).toLocaleString(undefined,{month:'long'})}</option>)}</select></label></div><button className="primary-action" disabled={create.isPending} onClick={()=>create.mutate()}>Create payroll run</button></section>
 <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Payroll periods</h2><p>{items.length} payroll runs</p></div><button className="subtle-action" onClick={()=>runs.refetch()}>Refresh</button></div>{runs.isLoading?<div className="empty-state">Loading payroll…</div>:runs.isError?<div className="error-state">{apiErrorMessage(runs.error)}</div>:items.length===0?<div className="empty-state">No payroll runs have been created.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Period</th><th>Status</th><th>Gross</th><th>Deductions</th><th>Net</th><th>Workflow</th></tr></thead><tbody>{items.map(run=><tr key={run.id}><td><b>{new Date(run.year,run.month-1).toLocaleString(undefined,{month:'short',year:'numeric'})}</b></td><td>{run.status}</td><td>{run.grossTotal??'—'}</td><td>{run.deductionsTotal??'—'}</td><td>{run.netTotal??'—'}</td><td><div className="action-row">{!['Approved','Paid'].includes(run.status)&&<button className="table-action" disabled={calculate.isPending} onClick={()=>calculate.mutate(run.id)}>Calculate</button>}{run.status==='Calculated'&&<button className="table-action" disabled={approve.isPending} onClick={()=>approve.mutate(run.id)}>Approve</button>}</div></td></tr>)}</tbody></table></div>}</section></div>;
}
