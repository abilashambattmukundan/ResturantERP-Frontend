import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { organizationService, applicationRoleService } from '../services/management-api';
import { createUserSchema } from '../schemas/management-schemas';
import { getBranches } from '../../../lib/identity';
import { apiErrorMessage } from '../../../lib/api';

const createUserSchema = z.object({ objectId: z.string().uuid('Enter a valid Microsoft Entra object ID.'), role: z.string().min(1), branchIds: z.array(z.string().uuid()) });
const roles = ['OrganizationAdmin','BranchManager','Cashier','Waiter','KitchenStaff','InventoryManager','Accountant','HrManager','PayrollManager'];
type UserRecord = { id: string; tenantId: string; objectId: string; role: string; isActive: boolean; branchIds: string[]; createdAtUtc: string };
export function IdentityUsersPage() {
  const queryClient = useQueryClient();
  const [objectId, setObjectId] = useState('');
  const [role, setRole] = useState('Cashier');
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [targetUser,setTargetUser] = useState('');
  const [appCode,setAppCode] = useState('pos');
  const [appBranch,setAppBranch] = useState('');
  const [appRole,setAppRole] = useState('Cashier');
  const [roleMessage,setRoleMessage] = useState('');
  const users = useQuery({ queryKey: ['management','identity','users'], queryFn: organizationService.users });
  const branches = useQuery({ queryKey: ['identity','branches'], queryFn: getBranches });
  const appEntitlements = useQuery({ queryKey: ['management','app-branch-entitlements',appCode], queryFn: () => applicationRoleService.branchEntitlements(appCode) });
  const create = useMutation({ mutationFn: () => {
    const payload = createUserSchema.parse({ objectId, role, branchIds: role === 'OrganizationAdmin' ? [] : branchIds });
    return organizationService.createUser(payload);
  }, onSuccess: async () => { setObjectId(''); setBranchIds([]); setError(''); await queryClient.invalidateQueries({ queryKey: ['management','identity','users'] }); }, onError: (reason) => setError(apiErrorMessage(reason)) });
  const assignAppRole = useMutation({ mutationFn: () => applicationRoleService.assign(targetUser,appCode,appBranch,appRole), onSuccess: () => { setRoleMessage('Application role assigned.'); setError(''); }, onError: (reason) => setError(apiErrorMessage(reason)) });
  const revokeAppRole = useMutation({ mutationFn: () => applicationRoleService.revoke(targetUser,appCode,appBranch), onSuccess: () => { setRoleMessage('Application role revoked.'); setError(''); }, onError: (reason) => setError(apiErrorMessage(reason)) });
  const toggle = useMutation({ mutationFn: (user: UserRecord) => organizationService.updateUserStatus(user.id, !user.isActive), onSuccess: () => queryClient.invalidateQueries({ queryKey: ['management','identity','users'] }), onError: (reason) => setError(apiErrorMessage(reason)) });
  const rows = useMemo(() => (Array.isArray(users.data) ? users.data as UserRecord[] : []), [users.data]);
  const appRoles:Record<string,string[]>={management:['BranchManager','Accountant','InventoryManager'],pos:['BranchManager','Cashier'],waiter:['BranchManager','Waiter'],kitchen:['BranchManager','KitchenStaff'],'token-display':['BranchManager','TokenDisplayStaff'],'online-ordering':['BranchManager'],operations:['BranchManager','InventoryManager','Accountant'],hrms:['BranchManager','HrManager','PayrollManager','Employee']};
  const enabledEntitlements=(appEntitlements.data??[]) as Array<{branchId:string;isEnabled:boolean;features:string[]}>;
  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>ACCESS CONTROL</div><h1>Users & roles</h1><p>Manage Entra-linked staff membership, roles and branch grants.</p></div><span className="status-pill">Database authoritative</span></div>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Add organization user</h2><p>Use the user's Microsoft Entra object ID. Email matching is not supported.</p></div></div>
      <div className="form-grid"><label>Entra object ID<input value={objectId} onChange={e=>setObjectId(e.target.value)} placeholder="00000000-0000-0000-0000-000000000000"/></label><label>Application role<select value={role} onChange={e=>setRole(e.target.value)}>{roles.map(item=><option key={item}>{item}</option>)}</select></label>
      {role !== 'OrganizationAdmin' && <label className="span-two">Permitted branches<div className="branch-checks">{(branches.data ?? []).map((b) => <label key={b.id} className="check-option"><input type="checkbox" checked={branchIds.includes(b.id)} onChange={e=>setBranchIds(current=>e.target.checked?[...current,b.id]:current.filter(id=>id!==b.id))}/>{b.name}</label>)}</div></label>}
      </div>{error && <p className="error-text" role="alert">{error}</p>}<button className="primary-action" disabled={create.isPending || !objectId.trim()} onClick={()=>create.mutate()}>{create.isPending?'Creating…':'Create membership'}</button>
    </section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Application-specific branch roles</h2><p>Assign roles independently per application and branch. The backend validates the subscription and role matrix.</p></div></div>
      <div className="form-grid">
        <label>Staff membership<select value={targetUser} onChange={e=>setTargetUser(e.target.value)}><option value="">Select staff user</option>{rows.map(user=><option key={user.id} value={user.id}>{user.objectId} · {user.role}</option>)}</select></label>
        <label>Application<select value={appCode} onChange={e=>{setAppCode(e.target.value);setAppBranch('');setAppRole(({management:'BranchManager',pos:'Cashier',waiter:'Waiter',kitchen:'KitchenStaff','token-display':'TokenDisplayStaff','online-ordering':'BranchManager',operations:'InventoryManager',hrms:'HrManager'} as Record<string,string>)[e.target.value]);}}>{Object.keys(appRoles).map(code=><option key={code} value={code}>{code}</option>)}</select></label>
        <label>Enabled application branch<select value={appBranch} onChange={e=>setAppBranch(e.target.value)}><option value="">Select enabled branch</option>{enabledEntitlements.filter(x=>x.isEnabled).map(ent=>{const b=branches.data?.find(item=>item.id===ent.branchId);return <option key={ent.branchId} value={ent.branchId}>{b?.name??ent.branchId}</option>;})}</select></label>
        <label>Application role<select value={appRole} onChange={e=>setAppRole(e.target.value)}>{appRoles[appCode].map(roleName=><option key={roleName}>{roleName}</option>)}</select></label>
      </div>
      {roleMessage&&<p className="success-text">{roleMessage}</p>}
      <div className="action-row"><button className="primary-action" disabled={assignAppRole.isPending||!targetUser||!appBranch} onClick={()=>{setRoleMessage('');assignAppRole.mutate();}}>Assign role</button><button className="subtle-action" disabled={revokeAppRole.isPending||!targetUser||!appBranch} onClick={()=>{setRoleMessage('');revokeAppRole.mutate();}}>Revoke role</button></div>
    </section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Organization memberships</h2><p>{rows.length} user records returned by the backend.</p></div><button className="subtle-action" onClick={()=>users.refetch()}>Refresh</button></div>
      {users.isLoading ? <div className="empty-state">Loading staff memberships…</div> : users.isError ? <div className="error-state">{apiErrorMessage(users.error)}</div> : rows.length === 0 ? <div className="empty-state">No staff memberships found.</div> :
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Identity object ID</th><th>Role</th><th>Branch grants</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(user=><tr key={user.id}><td><code>{user.objectId}</code></td><td>{user.role}</td><td>{user.role==='OrganizationAdmin'?'All organization branches':user.branchIds.length+' branch(es)'}</td><td><span className={user.isActive?'state-active':'state-inactive'}>{user.isActive?'Active':'Inactive'}</span></td><td><button className="table-action" disabled={toggle.isPending} onClick={()=>toggle.mutate(user)}>{user.isActive?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
