import { useCurrentBranchId } from '../../../lib/use-branch';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useHrmsEmployees } from '../hooks/use-hrms-employees';
import { z } from 'zod';
import { hrmsAdminService } from '../services/hrms-api';
import { apiErrorMessage } from '../../../lib/api';

const employeeSchema=z.object({
 employeeCode:z.string().trim().min(1).max(40),firstName:z.string().trim().min(1).max(100),lastName:z.string().trim().min(1).max(100),
 email:z.string().email().nullable(),phone:z.string().max(40).nullable(),joiningDate:z.string().date(),
 departmentId:z.string().uuid().nullable(),designationId:z.string().uuid().nullable(),dateOfBirth:z.string().date().nullable(),
 addressLine1:z.string().max(200).nullable(),addressLine2:z.string().max(200).nullable(),city:z.string().max(100).nullable(),
 state:z.string().max(100).nullable(),postalCode:z.string().max(20).nullable(),countryCode:z.string().max(2).nullable(),
 emergencyContactName:z.string().max(100).nullable(),emergencyContactPhone:z.string().max(40).nullable(),
 employmentType:z.enum(['FullTime','PartTime','Contract','Temporary','Intern']),
}).refine(v=>(v.emergencyContactName===null)===(v.emergencyContactPhone===null),{message:'Emergency contact name and phone must be provided together.'});
type Employee={id:string;employeeCode:string;firstName:string;lastName:string;email?:string;phone?:string;joiningDate:string;status:string;departmentId?:string;designationId?:string;hasLinkedIdentity?:boolean};
type Department={id:string;code:string;name:string;isActive:boolean};
type Designation={id:string;code:string;name:string;departmentId?:string|null;isActive:boolean};
export function HrmsEmployeesPage(){
 const qc=useQueryClient();const branchId=useCurrentBranchId();
 const [search,setSearch]=useState('');const [showForm,setShowForm]=useState(false);const [error,setError]=useState('');
 const [form,setForm]=useState({employeeCode:'',firstName:'',lastName:'',email:'',phone:'',joiningDate:new Date().toISOString().slice(0,10),dateOfBirth:'',addressLine1:'',addressLine2:'',city:'',state:'',postalCode:'',countryCode:'IN',departmentId:'',designationId:'',emergencyContactName:'',emergencyContactPhone:'',employmentType:'FullTime'});
 const employees=useHrmsEmployees(branchId, search);
 const departments=useQuery({queryKey:['hrms','departments',branchId],queryFn:()=>hrmsAdminService.departments(branchId),enabled:Boolean(branchId)});
 const designations=useQuery({queryKey:['hrms','designations',branchId],queryFn:()=>hrmsAdminService.designations(branchId),enabled:Boolean(branchId)});
 const create=useMutation({mutationFn:()=>hrmsAdminService.createEmployee(branchId,employeeSchema.parse({...form,email:form.email||null,phone:form.phone||null,departmentId:form.departmentId||null,designationId:form.designationId||null,dateOfBirth:form.dateOfBirth||null,addressLine1:form.addressLine1||null,addressLine2:form.addressLine2||null,city:form.city||null,state:form.state||null,postalCode:form.postalCode||null,countryCode:form.countryCode||null,emergencyContactName:form.emergencyContactName||null,emergencyContactPhone:form.emergencyContactPhone||null})),onSuccess:async()=>{setShowForm(false);setError('');setForm(v=>({...v,employeeCode:'',firstName:'',lastName:'',email:'',phone:''}));await qc.invalidateQueries({queryKey:['hrms','employees',branchId]});},onError:e=>setError(apiErrorMessage(e))});
 const status=useMutation({mutationFn:(v:{id:string;status:string})=>hrmsAdminService.setEmployeeStatus(branchId,v.id,v.status),onSuccess:()=>qc.invalidateQueries({queryKey:['hrms','employees',branchId]}),onError:e=>setError(apiErrorMessage(e))});
 const rows=(employees.data??[]) as Employee[];
 if(!branchId)return <div className="feature-page"><h1>Employees</h1><div className="notice">Choose an HRMS-enabled branch to view employee records.</div></div>;
 return <div className="feature-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>PEOPLE OPERATIONS</div><h1>Employee directory</h1><p>Branch-scoped employee records and onboarding identity status.</p></div><button className="primary-action" onClick={()=>setShowForm(v=>!v)}>{showForm?'Close form':'Register employee'}</button></div>
 {error&&<p className="error-text" role="alert">{error}</p>}
 {showForm&&<section className="feature-panel"><div className="feature-panel-heading"><div><h2>New employee record</h2><p>Registration is restricted to authorized HR managers. Link the Entra identity separately after verifying the employee.</p></div></div><div className="form-grid">
 <label>Employee code<input value={form.employeeCode} onChange={e=>setForm(v=>({...v,employeeCode:e.target.value}))}/></label><label>Employment type<select value={form.employmentType} onChange={e=>setForm(v=>({...v,employmentType:e.target.value}))}>{['FullTime','PartTime','Contract','Temporary','Intern'].map(x=><option key={x}>{x}</option>)}</select></label><label>Department<select value={form.departmentId} onChange={e=>setForm(v=>({...v,departmentId:e.target.value,designationId:''}))}><option value="">Unassigned</option>{((departments.data??[]) as Department[]).filter(x=>x.isActive).map(x=><option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}</select></label><label>Designation<select value={form.designationId} onChange={e=>setForm(v=>({...v,designationId:e.target.value}))}><option value="">Unassigned</option>{((designations.data??[]) as Designation[]).filter(x=>x.isActive&&(!form.departmentId||x.departmentId===form.departmentId)).map(x=><option key={x.id} value={x.id}>{x.code} · {x.name}</option>)}</select></label>
 <label>First name<input value={form.firstName} onChange={e=>setForm(v=>({...v,firstName:e.target.value}))}/></label><label>Last name<input value={form.lastName} onChange={e=>setForm(v=>({...v,lastName:e.target.value}))}/></label>
 <label>Email<input type="email" value={form.email} onChange={e=>setForm(v=>({...v,email:e.target.value}))}/></label><label>Phone<input value={form.phone} onChange={e=>setForm(v=>({...v,phone:e.target.value}))}/></label>
 <label>Joining date<input type="date" value={form.joiningDate} onChange={e=>setForm(v=>({...v,joiningDate:e.target.value}))}/></label><label>Date of birth<input type="date" value={form.dateOfBirth} onChange={e=>setForm(v=>({...v,dateOfBirth:e.target.value}))}/></label>
 <label>Address line 1<input value={form.addressLine1} onChange={e=>setForm(v=>({...v,addressLine1:e.target.value}))}/></label><label>Address line 2<input value={form.addressLine2} onChange={e=>setForm(v=>({...v,addressLine2:e.target.value}))}/></label>
 <label>City<input value={form.city} onChange={e=>setForm(v=>({...v,city:e.target.value}))}/></label><label>State<input value={form.state} onChange={e=>setForm(v=>({...v,state:e.target.value}))}/></label>
 <label>Postal code<input value={form.postalCode} onChange={e=>setForm(v=>({...v,postalCode:e.target.value}))}/></label><label>Country code<input maxLength={2} value={form.countryCode} onChange={e=>setForm(v=>({...v,countryCode:e.target.value.toUpperCase()}))}/></label>
 <label>Emergency contact<input value={form.emergencyContactName} onChange={e=>setForm(v=>({...v,emergencyContactName:e.target.value}))}/></label><label>Emergency phone<input value={form.emergencyContactPhone} onChange={e=>setForm(v=>({...v,emergencyContactPhone:e.target.value}))}/></label>
 </div><button className="primary-action" disabled={create.isPending||!form.employeeCode||!form.firstName||!form.lastName||!form.joiningDate} onClick={()=>create.mutate()}>{create.isPending?'Registering…':'Create employee record'}</button></section>}
 <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Employees</h2><p>{rows.length} employee records returned from HRMS.</p></div><button className="subtle-action" onClick={()=>employees.refetch()}>Refresh</button></div><input className="table-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search employee code, name or email…"/>
 {employees.isLoading?<div className="empty-state">Loading employees…</div>:employees.isError?<div className="error-state">{apiErrorMessage(employees.error)}</div>:rows.length===0?<div className="empty-state">No employee records match this branch and search.</div>:<div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Code</th><th>Contact</th><th>Joining date</th><th>Login link</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(e=><tr key={e.id}><td><b>{e.firstName} {e.lastName}</b></td><td><code>{e.employeeCode}</code></td><td>{e.email||e.phone||'—'}</td><td>{e.joiningDate}</td><td>{e.hasLinkedIdentity?'Linked':'Not linked'}</td><td>{e.status}</td><td>{e.status==='Active'?<button className="table-action" onClick={()=>status.mutate({id:e.id,status:'suspended'})}>Suspend</button>:e.status==='Suspended'?<button className="table-action" onClick={()=>status.mutate({id:e.id,status:'active'})}>Activate</button>:<span className="muted">—</span>}</td></tr>)}</tbody></table></div>}
 </section></div>;
}
