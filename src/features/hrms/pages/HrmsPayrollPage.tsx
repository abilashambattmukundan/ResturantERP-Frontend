import { useCurrentBranchId } from '../../../lib/use-branch';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hrmsAdminService, hrmsService } from '../services/hrms-api';
import { apiErrorMessage } from '../../../lib/api';

type PayrollRun = { id: string; year: number; month: number; status: string; grossTotal?: number; deductionsTotal?: number; netTotal?: number };
type Employee = { id: string; employeeCode: string; firstName: string; lastName: string; status: string };
type SalaryStructure = { id: string; employeeId: string; employeeCode?: string; employeeName?: string; basicMonthly: number; allowancesMonthly: number; fixedDeductionsMonthly: number; overtimeHourlyRate: number; currencyCode: string; effectiveFrom: string; effectiveTo?: string | null };

const today = () => new Date().toISOString().slice(0, 10);

export function HrmsPayrollPage() {
  const qc = useQueryClient();
  const branchId = useCurrentBranchId();
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [error, setError] = useState('');
  const [salary, setSalary] = useState({ employeeId: '', basicMonthly: '', allowancesMonthly: '0', fixedDeductionsMonthly: '0', overtimeHourlyRate: '0', currencyCode: 'INR', effectiveFrom: today() });

  const runs = useQuery({ queryKey: ['hrms', 'payroll-runs', branchId], queryFn: () => hrmsService.payroll(branchId), enabled: Boolean(branchId) });
  const employees = useQuery({ queryKey: ['hrms', 'employees', branchId], queryFn: () => hrmsService.employees(branchId), enabled: Boolean(branchId) });
  const structures = useQuery({ queryKey: ['hrms', 'salary-structures', branchId], queryFn: () => hrmsAdminService.salaryStructures(branchId), enabled: Boolean(branchId) });

  const refreshRuns = () => qc.invalidateQueries({ queryKey: ['hrms', 'payroll-runs', branchId] });
  const refreshSalary = () => qc.invalidateQueries({ queryKey: ['hrms', 'salary-structures', branchId] });
  const create = useMutation({
    mutationFn: () => hrmsAdminService.createPayrollRun(branchId, Number(year), Number(month)),
    onSuccess: refreshRuns,
    onError: reason => setError(apiErrorMessage(reason)),
  });
  const calculate = useMutation({
    mutationFn: (id: string) => hrmsAdminService.calculatePayroll(branchId, id),
    onSuccess: refreshRuns,
    onError: reason => setError(apiErrorMessage(reason)),
  });
  const approve = useMutation({
    mutationFn: (id: string) => hrmsAdminService.approvePayroll(branchId, id),
    onSuccess: refreshRuns,
    onError: reason => setError(apiErrorMessage(reason)),
  });
  const createSalary = useMutation({
    mutationFn: () => hrmsAdminService.createSalaryStructure(branchId, {
      employeeId: salary.employeeId,
      basicMonthly: Number(salary.basicMonthly),
      allowancesMonthly: Number(salary.allowancesMonthly),
      fixedDeductionsMonthly: Number(salary.fixedDeductionsMonthly),
      overtimeHourlyRate: Number(salary.overtimeHourlyRate),
      currencyCode: salary.currencyCode.toUpperCase(),
      effectiveFrom: salary.effectiveFrom,
    }),
    onSuccess: async () => {
      setSalary(value => ({ ...value, basicMonthly: '' }));
      setError('');
      await refreshSalary();
    },
    onError: reason => setError(apiErrorMessage(reason)),
  });

  const runRows = (runs.data ?? []) as PayrollRun[];
  const employeeRows = (employees.data ?? []) as Employee[];
  const salaryRows = (structures.data ?? []) as SalaryStructure[];

  if (!branchId) return <div className="feature-page"><h1>Payroll</h1><div className="notice">Select an HRMS-enabled branch first.</div></div>;

  return <div className="feature-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/>PAYROLL OPERATIONS</div><h1>Payroll & salary structures</h1><p>Maintain effective-dated compensation, calculate monthly payroll and approve verified payroll snapshots.</p></div><span className="status-pill">Payroll capability</span></div>
    {error && <p className="error-text" role="alert">{error}</p>}

    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Configure employee salary</h2><p>Salary coverage must be continuous and non-overlapping for every active employee during payroll calculation.</p></div></div>
      <div className="form-grid">
        <label className="span-two">Employee<select value={salary.employeeId} onChange={event => setSalary(value => ({ ...value, employeeId: event.target.value }))}><option value="">Select employee</option>{employeeRows.filter(employee => !['terminated', 'suspended'].includes(employee.status.toLowerCase())).map(employee => <option key={employee.id} value={employee.id}>{employee.employeeCode} · {employee.firstName} {employee.lastName}</option>)}</select></label>
        <label>Basic monthly<input type="number" min="0" step="0.01" value={salary.basicMonthly} onChange={event => setSalary(value => ({ ...value, basicMonthly: event.target.value }))}/></label>
        <label>Allowances monthly<input type="number" min="0" step="0.01" value={salary.allowancesMonthly} onChange={event => setSalary(value => ({ ...value, allowancesMonthly: event.target.value }))}/></label>
        <label>Fixed deductions monthly<input type="number" min="0" step="0.01" value={salary.fixedDeductionsMonthly} onChange={event => setSalary(value => ({ ...value, fixedDeductionsMonthly: event.target.value }))}/></label>
        <label>Overtime hourly rate<input type="number" min="0" step="0.01" value={salary.overtimeHourlyRate} onChange={event => setSalary(value => ({ ...value, overtimeHourlyRate: event.target.value }))}/></label>
        <label>Currency code<input maxLength={3} value={salary.currencyCode} onChange={event => setSalary(value => ({ ...value, currencyCode: event.target.value.toUpperCase() }))}/></label>
        <label>Effective from<input type="date" value={salary.effectiveFrom} onChange={event => setSalary(value => ({ ...value, effectiveFrom: event.target.value }))}/></label>
      </div>
      <button className="primary-action" disabled={createSalary.isPending || !salary.employeeId || !salary.basicMonthly || Number(salary.basicMonthly) <= 0} onClick={() => createSalary.mutate()}>{createSalary.isPending ? 'Saving…' : 'Create salary structure'}</button>
    </section>

    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Effective salary structures</h2><p>{salaryRows.length} records returned for this branch.</p></div><button className="subtle-action" onClick={() => structures.refetch()}>Refresh</button></div>
      {structures.isLoading ? <div className="empty-state">Loading salary structures…</div> : structures.isError ? <div className="error-state">{apiErrorMessage(structures.error)}</div> : salaryRows.length === 0 ? <div className="empty-state">No salary structures found.</div> :
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Employee</th><th>Basic</th><th>Allowances</th><th>Deductions</th><th>Overtime rate</th><th>Currency</th><th>Effective</th></tr></thead><tbody>{salaryRows.map(item => <tr key={item.id}><td><b>{item.employeeName || item.employeeCode || item.employeeId}</b></td><td>{item.basicMonthly.toFixed(2)}</td><td>{item.allowancesMonthly.toFixed(2)}</td><td>{item.fixedDeductionsMonthly.toFixed(2)}</td><td>{item.overtimeHourlyRate.toFixed(2)}</td><td>{item.currencyCode}</td><td>{item.effectiveFrom} – {item.effectiveTo || 'Current'}</td></tr>)}</tbody></table></div>}
    </section>

    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Create payroll period</h2><p>Salary, attendance, approved overtime, absences and unpaid leave are snapshotted by calculation.</p></div></div>
      <div className="form-grid"><label>Year<input type="number" min="2020" max="2100" value={year} onChange={event => setYear(event.target.value)}/></label><label>Month<select value={month} onChange={event => setMonth(event.target.value)}>{Array.from({ length: 12 }, (_, index) => index + 1).map(value => <option key={value} value={value}>{new Date(2026, value - 1).toLocaleString(undefined, { month: 'long' })}</option>)}</select></label></div>
      <button className="primary-action" disabled={create.isPending} onClick={() => create.mutate()}>Create payroll run</button>
    </section>

    <section className="feature-panel">
      <div className="feature-panel-heading"><div><h2>Payroll periods</h2><p>{runRows.length} payroll runs</p></div><button className="subtle-action" onClick={() => runs.refetch()}>Refresh</button></div>
      {runs.isLoading ? <div className="empty-state">Loading payroll…</div> : runs.isError ? <div className="error-state">{apiErrorMessage(runs.error)}</div> : runRows.length === 0 ? <div className="empty-state">No payroll runs have been created.</div> :
        <div className="table-wrap"><table className="data-table"><thead><tr><th>Period</th><th>Status</th><th>Gross</th><th>Deductions</th><th>Net</th><th>Workflow</th></tr></thead><tbody>{runRows.map(run => <tr key={run.id}><td><b>{new Date(run.year, run.month - 1).toLocaleString(undefined, { month: 'short', year: 'numeric' })}</b></td><td>{run.status}</td><td>{run.grossTotal ?? '—'}</td><td>{run.deductionsTotal ?? '—'}</td><td>{run.netTotal ?? '—'}</td><td><div className="action-row">{!['Approved', 'Paid'].includes(run.status) && <button className="table-action" disabled={calculate.isPending} onClick={() => calculate.mutate(run.id)}>Calculate</button>}{run.status === 'Calculated' && <button className="table-action" disabled={approve.isPending} onClick={() => approve.mutate(run.id)}>Approve</button>}</div></td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}
