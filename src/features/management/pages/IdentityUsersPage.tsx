import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { organizationService, type UserApplicationBranchRole } from '../services/management-api';
import { useManagementUsers } from '../hooks/use-management-access';
import { createUserSchema } from '../schemas/management-schemas';
import { getApplicationAccess, getBranches } from '../../../lib/identity';
import { apiErrorMessage } from '../../../lib/api';

const roles = ['OrganizationAdmin','BranchManager','Cashier','Waiter','KitchenStaff','InventoryManager','Accountant','HrManager','PayrollManager','TokenDisplayStaff','Employee'];
const applicationRoles: Record<string, string[]> = {
  management: ['BranchManager', 'Accountant', 'InventoryManager'],
  pos: ['BranchManager', 'Cashier'],
  waiter: ['BranchManager', 'Waiter'],
  kitchen: ['BranchManager', 'KitchenStaff'],
  'token-display': ['BranchManager', 'TokenDisplayStaff'],
  'online-ordering': ['BranchManager'],
  operations: ['BranchManager', 'InventoryManager', 'Accountant'],
  hrms: ['BranchManager', 'HrManager', 'PayrollManager', 'Employee'],
};
const applicationLabels: Record<string, string> = {
  management: 'Management',
  pos: 'POS',
  waiter: 'Waiter',
  kitchen: 'Kitchen',
  'token-display': 'Token Display',
  'online-ordering': 'Online Ordering',
  operations: 'Operations',
  hrms: 'HRMS',
};
type UserRecord = { id: string; email: string; displayName: string; role: string; isActive: boolean; branchIds: string[]; createdAtUtc: string };

export function IdentityUsersPage() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Cashier');
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [applicationCode, setApplicationCode] = useState('pos');
  const [branchId, setBranchId] = useState('');
  const [applicationRole, setApplicationRole] = useState('Cashier');
  const [error, setError] = useState('');

  const users = useManagementUsers();
  const branches = useQuery({ queryKey: ['identity', 'branches', 'management'], queryFn: getBranches });
  const applicationAccess = useQuery({ queryKey: ['identity', 'application-access'], queryFn: getApplicationAccess });
  const rows = useMemo(() => (Array.isArray(users.data) ? users.data as UserRecord[] : []), [users.data]);
  const selectedApplication = applicationAccess.data?.find(item => item.applicationCode === applicationCode);
  const enabledBranchIds = new Set((selectedApplication?.branches ?? []).filter(item => item.isEnabled).map(item => item.branchId));
  const availableBranches = (branches.data ?? []).filter(item => enabledBranchIds.has(item.id));
  const roleOptions = applicationRoles[applicationCode] ?? [];
  const assignedRoles = useQuery({
    queryKey: ['management', 'identity', 'application-roles', selectedUserId],
    queryFn: () => organizationService.applicationRoles(selectedUserId),
    enabled: Boolean(selectedUserId),
  });

  const create = useMutation({
    mutationFn: () => {
      const payload = createUserSchema.parse({ email, displayName, password, role, branchIds: role === 'OrganizationAdmin' ? [] : branchIds });
      return organizationService.createUser(payload);
    },
    onSuccess: async () => {
      setEmail('');
      setDisplayName('');
      setPassword('');
      setBranchIds([]);
      setError('');
      await queryClient.invalidateQueries({ queryKey: ['management','identity','users'] });
    },
    onError: (reason) => setError(apiErrorMessage(reason)),
  });
  const toggle = useMutation({
    mutationFn: (user: UserRecord) => organizationService.updateUserStatus(user.id, !user.isActive),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['management','identity','users'] });
      if (selectedUserId) await queryClient.invalidateQueries({ queryKey: ['management','identity','application-roles',selectedUserId] });
    },
    onError: (reason) => setError(apiErrorMessage(reason)),
  });
  const assign = useMutation({
    mutationFn: () => organizationService.assignApplicationBranchRole(selectedUserId, applicationCode, branchId, applicationRole),
    onSuccess: async () => {
      setError('');
      await queryClient.invalidateQueries({ queryKey: ['management','identity','application-roles',selectedUserId] });
    },
    onError: (reason) => setError(apiErrorMessage(reason)),
  });
  const revoke = useMutation({
    mutationFn: (item: UserApplicationBranchRole) =>
      organizationService.revokeApplicationBranchRole(item.membershipId, item.applicationCode, item.branchId),
    onSuccess: async () => {
      setError('');
      await queryClient.invalidateQueries({ queryKey: ['management','identity','application-roles',selectedUserId] });
    },
    onError: (reason) => setError(apiErrorMessage(reason)),
  });

  const handleApplicationChange = (value: string) => {
    setApplicationCode(value);
    setApplicationRole(applicationRoles[value]?.[0] ?? '');
    setBranchId('');
  };

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>ACCESS CONTROL</div><h1>Users & roles</h1><p>Create RestaurantERP-managed staff accounts and assign organization, application and branch permissions.</p></div><span className="status-pill">Database authoritative</span></div>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Add organization user</h2><p>Create a RestaurantERP account with an organization-managed email and initial password.</p></div></div>
      <div className="form-grid"><label>Work email<input type="email" autoComplete="off" value={email} onChange={e=>setEmail(e.target.value)} placeholder="staff@restaurant.com"/></label><label>Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="Staff member name"/></label><label>Initial password<input type="password" autoComplete="new-password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 12 characters"/></label><label>Initial organization role<select value={role} onChange={e=>setRole(e.target.value)}>{roles.map(item=><option key={item}>{item}</option>)}</select></label>
      {role !== 'OrganizationAdmin' && <label className="span-two">Initial permitted branches<div className="branch-checks">{(branches.data ?? []).map((b) => <label key={b.id} className="check-option"><input type="checkbox" checked={branchIds.includes(b.id)} onChange={e=>setBranchIds(current=>e.target.checked?[...current,b.id]:current.filter(id=>id!==b.id))}/>{b.name}</label>)}</div></label>}
      </div>{error && <p className="error-text" role="alert">{error}</p>}<button className="primary-action" disabled={create.isPending || !email.trim() || !displayName.trim() || password.length < 12} onClick={()=>create.mutate()}>{create.isPending?'Creating…':'Create RestaurantERP account'}</button>
    </section>
    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Application-specific branch roles</h2><p>Assign a distinct role for each application and branch. The backend validates the subscription, branch entitlement and membership before saving the change.</p></div></div>
      <div className="form-grid">
        <label>Staff membership<select value={selectedUserId} onChange={e=>setSelectedUserId(e.target.value)}><option value="">Select staff member</option>{rows.map(user=><option key={user.id} value={user.id}>{user.displayName} · {user.email} · {user.role}</option>)}</select></label>
        <label>Application<select value={applicationCode} onChange={e=>handleApplicationChange(e.target.value)}>{Object.entries(applicationLabels).map(([code,label])=><option key={code} value={code}>{label}</option>)}</select></label>
        <label>Entitled branch<select value={branchId} onChange={e=>setBranchId(e.target.value)}><option value="">Select branch</option>{availableBranches.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Application role<select value={applicationRole} onChange={e=>setApplicationRole(e.target.value)}>{roleOptions.map(item=><option key={item} value={item}>{item}</option>)}</select></label>
      </div>
      {!selectedApplication?.isSubscriptionEffective && <p className="notice">This application has no effective subscription for the organization.</p>}
      {selectedApplication?.isSubscriptionEffective && availableBranches.length === 0 && <p className="notice">No active branch is enabled for this application. Configure the branch entitlement before assigning a role.</p>}
      <button className="primary-action" disabled={!selectedUserId || !branchId || !applicationRole || !selectedApplication?.isSubscriptionEffective || assign.isPending} onClick={()=>assign.mutate()}>{assign.isPending?'Saving…':'Assign application role'}</button>
      {assignedRoles.isLoading && selectedUserId && <div className="empty-state">Loading application roles…</div>}
      {assignedRoles.isError && <div className="error-state">{apiErrorMessage(assignedRoles.error)}</div>}
      {selectedUserId && assignedRoles.data && <div className="table-wrap"><table className="data-table"><thead><tr><th>Application</th><th>Branch</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {assignedRoles.data.length === 0 ? <tr><td colSpan={5}>No application roles assigned.</td></tr> : assignedRoles.data.map(item=><tr key={item.applicationCode+item.branchId}><td>{applicationLabels[item.applicationCode] ?? item.applicationCode}</td><td>{(branches.data ?? []).find(branch=>branch.id===item.branchId)?.name ?? item.branchId}</td><td>{item.role}</td><td><span className={item.isActive?'state-active':'state-inactive'}>{item.isActive?'Active':'Revoked'}</span></td><td>{item.isActive && <button className="table-action" disabled={revoke.isPending} onClick={()=>revoke.mutate(item)}>Revoke</button>}</td></tr>)}
      </tbody></table></div>}
    </section>
    <section className="feature-panel"><div className="feature-panel-heading"><div><h2>Organization memberships</h2><p>{rows.length} user records returned by the backend.</p></div><button className="subtle-action" onClick={()=>users.refetch()}>Refresh</button></div>
      {users.isLoading ? <div className="empty-state">Loading staff memberships…</div> : users.isError ? <div className="error-state">{apiErrorMessage(users.error)}</div> : rows.length === 0 ? <div className="empty-state">No staff memberships found.</div> :
      <div className="table-wrap"><table className="data-table"><thead><tr><th>Staff account</th><th>Role</th><th>Branch grants</th><th>Status</th><th>Action</th></tr></thead><tbody>{rows.map(user=><tr key={user.id}><td><strong>{user.displayName}</strong><br/><code>{user.email}</code></td><td>{user.role}</td><td>{user.role==='OrganizationAdmin'?'All organization branches':user.branchIds.length+' branch(es)'}</td><td><span className={user.isActive?'state-active':'state-inactive'}>{user.isActive?'Active':'Inactive'}</span></td><td><button className="table-action" disabled={toggle.isPending} onClick={()=>toggle.mutate(user)}>{user.isActive?'Deactivate':'Activate'}</button></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
