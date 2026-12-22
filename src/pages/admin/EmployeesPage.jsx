import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, Edit3, Plus, Trash2, UserCheck, UserPlus, UserX, Users } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  createDepartment,
  deleteDepartment,
  fetchDepartments,
  fetchEmployees,
  inviteEmployee,
  updateDepartment,
  updateEmployee,
} from '../../services/employeeService';
import { fetchWorkSchedules } from '../../services/settingsService';
import { formatShortDate, formatTimeOfDay } from '../../utils/date';

const EMPTY_INVITE = {
  full_name: '',
  email: '',
  employee_id: '',
  phone: '',
  designation: '',
  department_id: '',
  work_schedule_id: '',
  joining_date: new Date().toISOString().slice(0, 10),
  role: 'employee',
};

const INPUT_CLS = 'h-10 w-full rounded-lg border border-white/10 bg-[#08080A] px-3 text-sm text-white placeholder:text-zinc-500 outline-none transition-all focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20';
const LABEL_CLS = 'block text-xs font-medium text-zinc-300 mb-1.5';

function Avatar({ name, url }) {
  const initials = (name || 'U').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'U';
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-500/15 text-xs font-semibold text-orange-400 overflow-hidden ring-1 ring-orange-500/30">
      {url ? <img src={url} alt={name} referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : initials}
    </div>
  );
}

export default function EmployeesPage() {
  const { configured, schemaMissing, timezone } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState('employees');
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [filterDept, setFilterDept] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [inviteOpen, setInviteOpen] = useState(searchParams.get('invite') === '1');
  const [inviteForm, setInviteForm] = useState(EMPTY_INVITE);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [viewingEmployee, setViewingEmployee] = useState(null);
  const [deptModal, setDeptModal] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [empList, deptList, schedList] = await Promise.all([
        fetchEmployees(),
        fetchDepartments(),
        fetchWorkSchedules(),
      ]);
      setEmployees(empList);
      setDepartments(deptList);
      setSchedules(schedList);
    } catch (err) {
      setError(err?.message || 'Unable to load employees.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredEmployees = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return employees.filter((emp) => {
      if (filterDept !== 'all' && emp.department_id !== filterDept) return false;
      if (filterStatus !== 'all' && emp.employment_status !== filterStatus) return false;
      if (q) {
        const hay = `${emp.full_name || ''} ${emp.email || ''} ${emp.employee_id || ''} ${emp.designation || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [employees, searchTerm, filterDept, filterStatus]);

  const handleInviteSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await inviteEmployee({
        ...inviteForm,
        department_id: inviteForm.department_id || null,
        work_schedule_id: inviteForm.work_schedule_id || null,
      });
      setInviteOpen(false);
      setInviteForm(EMPTY_INVITE);
      toast.success(
        res?.emailResult?.sent
          ? `Invitation sent to ${inviteForm.email} with branded email notification.`
          : `Employee ${inviteForm.full_name} invited via Supabase Auth.`,
      );
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to invite employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    if (!editingEmployee) return;
    setSaving(true);
    try {
      await updateEmployee(editingEmployee.id, {
        full_name: editingEmployee.full_name.trim(),
        employee_id: editingEmployee.employee_id?.trim() || null,
        phone: editingEmployee.phone?.trim() || '',
        designation: editingEmployee.designation?.trim() || '',
        department_id: editingEmployee.department_id || null,
        work_schedule_id: editingEmployee.work_schedule_id || null,
        joining_date: editingEmployee.joining_date || undefined,
        employment_status: editingEmployee.employment_status,
        role: editingEmployee.role,
      });
      setEditingEmployee(null);
      toast.success('Employee profile updated.');
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to update employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    const nextStatus = emp.employment_status === 'active' ? 'inactive' : 'active';
    try {
      await updateEmployee(emp.id, { employment_status: nextStatus });
      toast.success(`${emp.full_name} marked as ${nextStatus}.`);
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to update employee status.');
    }
  };

  const handleDeptSubmit = async (event) => {
    event.preventDefault();
    if (!deptModal) return;
    setSaving(true);
    try {
      if (deptModal.id) {
        await updateDepartment(deptModal.id, deptModal);
        toast.success('Department updated.');
      } else {
        await createDepartment(deptModal);
        toast.success('Department created.');
      }
      setDeptModal(null);
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to save department.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDept = async (dept) => {
    try {
      await deleteDepartment(dept.id);
      toast.success(`Department "${dept.name}" deleted.`);
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to delete department.');
    }
  };

  return (
    <AppShell pageTitle="Employees" searchValue={searchTerm} onSearchChange={setSearchTerm}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Employees & Departments</h1>
          <p className="mt-1 text-sm text-zinc-400">Manage staff profiles, secure invitations, schedules, and department teams</p>
        </div>
        {tab === 'departments' ? (
          <button
            type="button"
            disabled={!configured || schemaMissing}
            onClick={() => setDeptModal({ name: '', description: '', head_name: '' })}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-orange-500 px-4 text-[13px] font-semibold text-zinc-950 shadow-sm shadow-orange-500/20 hover:bg-orange-400 disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> Add Department
          </button>
        ) : (
          <button
            type="button"
            disabled={!configured || schemaMissing}
            onClick={() => setInviteOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-orange-500 px-4 text-[13px] font-semibold text-zinc-950 shadow-sm shadow-orange-500/20 hover:bg-orange-400 disabled:opacity-60 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" /> Add Employee
          </button>
        )}
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      <div className="mb-5 inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#08080A] p-1">
        <button
          type="button"
          onClick={() => setTab('employees')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'employees' ? 'bg-[#18181D] text-white ring-1 ring-white/10' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Employees ({employees.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('departments')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'departments' ? 'bg-[#18181D] text-white ring-1 ring-white/10' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Departments ({departments.length})
        </button>
      </div>

      {tab === 'employees' ? (
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] p-4">
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              aria-label="Filter department"
              className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-3 text-[13px] text-zinc-200 outline-none focus:border-orange-500"
            >
              <option value="all">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Filter status"
              className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-3 text-[13px] text-zinc-200 outline-none focus:border-orange-500"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="invited">Invited</option>
              <option value="inactive">Inactive</option>
            </select>
            <span className="ml-auto text-xs text-zinc-500 tabular-nums">
              {filteredEmployees.length} record(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#08080A]/80 text-xs font-medium text-zinc-400 border-b border-white/[0.08]">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {loading ? (
                  <>
                    <SkeletonRow cols={7} />
                    <SkeletonRow cols={7} />
                    <SkeletonRow cols={7} />
                  </>
                ) : filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={7}>
                      <EmptyState
                        icon={Users}
                        title="No employees found"
                        description="Invite your first employee to start tracking attendance."
                        action={
                          <button
                            type="button"
                            disabled={!configured || schemaMissing}
                            onClick={() => setInviteOpen(true)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-orange-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-60"
                          >
                            <UserPlus className="h-3.5 w-3.5" /> Invite Employee
                          </button>
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={emp.full_name || emp.email} url={emp.avatar_url} />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setViewingEmployee(emp)}
                              className="font-semibold text-white hover:text-orange-400 transition-colors text-left"
                            >
                              {emp.full_name || 'Unnamed'}
                            </button>
                            <p className="truncate text-xs text-zinc-400">{emp.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-zinc-300 whitespace-nowrap">{emp.employee_id || '—'}</td>
                      <td className="px-4 py-3 text-zinc-200 whitespace-nowrap">{emp.department?.name || '—'}</td>
                      <td className="px-4 py-3 text-zinc-400 whitespace-nowrap">{emp.designation || '—'}</td>
                      <td className="px-4 py-3 capitalize text-zinc-300 whitespace-nowrap">{emp.role}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className="text-xs font-semibold capitalize"
                          style={{
                            color: emp.employment_status === 'active' ? '#4ade80' : emp.employment_status === 'invited' ? '#fb923c' : '#a1a1aa',
                          }}
                        >
                          {emp.employment_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingEmployee({ ...emp })}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.06]"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(emp)}
                            title={emp.employment_status === 'active' ? 'Deactivate' : 'Activate'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#08080A] text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                          >
                            {emp.employment_status === 'active' ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] overflow-hidden">
          {departments.length === 0 ? (
            <EmptyState icon={Building2} title="No departments created" description="Organize employees into departments for filtering and reporting." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[#08080A]/80 text-xs font-medium text-zinc-400 border-b border-white/[0.08]">
                  <tr>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Head</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Employees</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {departments.map((dept) => {
                    const count = employees.filter((e) => e.department_id === dept.id).length;
                    return (
                      <tr key={dept.id} className="hover:bg-white/[0.03]">
                        <td className="px-4 py-3 font-semibold text-white">{dept.name}</td>
                        <td className="px-4 py-3 text-zinc-300">{dept.head_name || '—'}</td>
                        <td className="px-4 py-3 text-zinc-400">{dept.description || '—'}</td>
                        <td className="px-4 py-3 text-right font-semibold text-white tabular-nums">{count}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDeptModal({ ...dept })}
                              className="inline-flex h-8 items-center rounded-lg border border-white/10 bg-[#08080A] px-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.06]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDept(dept)}
                              aria-label="Delete department"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#08080A] text-zinc-400 hover:bg-red-500/15 hover:text-red-400 hover:border-red-500/30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {inviteOpen && (
        <Modal
          title="Invite Employee"
          description="Sends a secure invitation through the server-side Supabase Edge Function."
          onClose={() => setInviteOpen(false)}
          footer={
            <>
              <button type="button" onClick={() => setInviteOpen(false)} className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-4 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06]">
                Cancel
              </button>
              <button type="submit" form="invite-form" disabled={saving} className="h-9 rounded-lg bg-orange-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-60">
                {saving ? 'Sending invite...' : 'Send Invitation'}
              </button>
            </>
          }
        >
          <form id="invite-form" className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleInviteSubmit}>
            <div>
              <label htmlFor="inv-name" className={LABEL_CLS}>Full name</label>
              <input id="inv-name" className={INPUT_CLS} required value={inviteForm.full_name} onChange={(e) => setInviteForm({ ...inviteForm, full_name: e.target.value })} />
            </div>
            <div>
              <label htmlFor="inv-email" className={LABEL_CLS}>Work email</label>
              <input id="inv-email" type="email" className={INPUT_CLS} required value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} />
            </div>
            <div>
              <label htmlFor="inv-id" className={LABEL_CLS}>Employee ID</label>
              <input id="inv-id" className={INPUT_CLS} placeholder="EMP-001" value={inviteForm.employee_id} onChange={(e) => setInviteForm({ ...inviteForm, employee_id: e.target.value })} />
            </div>
            <div>
              <label htmlFor="inv-phone" className={LABEL_CLS}>Phone number</label>
              <input id="inv-phone" className={INPUT_CLS} value={inviteForm.phone} onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })} />
            </div>
            <div>
              <label htmlFor="inv-desig" className={LABEL_CLS}>Designation</label>
              <input id="inv-desig" className={INPUT_CLS} value={inviteForm.designation} onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })} />
            </div>
            <div>
              <label htmlFor="inv-join" className={LABEL_CLS}>Joining date</label>
              <input id="inv-join" type="date" className={INPUT_CLS} value={inviteForm.joining_date} onChange={(e) => setInviteForm({ ...inviteForm, joining_date: e.target.value })} />
            </div>
            <div>
              <label htmlFor="inv-dept" className={LABEL_CLS}>Department</label>
              <select id="inv-dept" className={INPUT_CLS} value={inviteForm.department_id} onChange={(e) => setInviteForm({ ...inviteForm, department_id: e.target.value })}>
                <option value="">Unassigned</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="inv-sched" className={LABEL_CLS}>Work schedule</label>
              <select id="inv-sched" className={INPUT_CLS} value={inviteForm.work_schedule_id} onChange={(e) => setInviteForm({ ...inviteForm, work_schedule_id: e.target.value })}>
                <option value="">Default schedule</option>
                {schedules.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="inv-role" className={LABEL_CLS}>Role</label>
              <select id="inv-role" className={INPUT_CLS} value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}>
                <option value="employee">Employee</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </form>
        </Modal>
      )}

      {editingEmployee && (
        <Modal
          title="Edit Employee Profile"
          onClose={() => setEditingEmployee(null)}
          footer={
            <>
              <button type="button" onClick={() => setEditingEmployee(null)} className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-4 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06]">
                Cancel
              </button>
              <button type="submit" form="edit-emp-form" disabled={saving} className="h-9 rounded-lg bg-orange-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          }
        >
          <form id="edit-emp-form" className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleEditSubmit}>
            <div>
              <label className={LABEL_CLS}>Full name</label>
              <input className={INPUT_CLS} required value={editingEmployee.full_name || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, full_name: e.target.value })} />
            </div>
            <div>
              <label className={LABEL_CLS}>Employee ID</label>
              <input className={INPUT_CLS} value={editingEmployee.employee_id || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, employee_id: e.target.value })} />
            </div>
            <div>
              <label className={LABEL_CLS}>Phone number</label>
              <input className={INPUT_CLS} value={editingEmployee.phone || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, phone: e.target.value })} />
            </div>
            <div>
              <label className={LABEL_CLS}>Designation</label>
              <input className={INPUT_CLS} value={editingEmployee.designation || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, designation: e.target.value })} />
            </div>
            <div>
              <label className={LABEL_CLS}>Department</label>
              <select className={INPUT_CLS} value={editingEmployee.department_id || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, department_id: e.target.value })}>
                <option value="">Unassigned</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Work schedule</label>
              <select className={INPUT_CLS} value={editingEmployee.work_schedule_id || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, work_schedule_id: e.target.value })}>
                <option value="">Default schedule</option>
                {schedules.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Joining date</label>
              <input type="date" className={INPUT_CLS} value={editingEmployee.joining_date || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, joining_date: e.target.value })} />
            </div>
            <div>
              <label className={LABEL_CLS}>Employment status</label>
              <select className={INPUT_CLS} value={editingEmployee.employment_status} onChange={(e) => setEditingEmployee({ ...editingEmployee, employment_status: e.target.value })}>
                <option value="active">Active</option>
                <option value="invited">Invited</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Role</label>
              <select className={INPUT_CLS} value={editingEmployee.role} onChange={(e) => setEditingEmployee({ ...editingEmployee, role: e.target.value })}>
                <option value="employee">Employee</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </form>
        </Modal>
      )}

      {viewingEmployee && (
        <Modal
          title={viewingEmployee.full_name || 'Employee Profile'}
          description={viewingEmployee.email}
          onClose={() => setViewingEmployee(null)}
          footer={
            <button
              type="button"
              onClick={() => { setEditingEmployee({ ...viewingEmployee }); setViewingEmployee(null); }}
              className="h-9 rounded-lg bg-orange-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-orange-400"
            >
              Edit Profile
            </button>
          }
        >
          <div className="mb-5 flex items-center gap-3.5">
            <Avatar name={viewingEmployee.full_name || viewingEmployee.email} url={viewingEmployee.avatar_url} />
            <div>
              <p className="text-sm font-semibold text-white">{viewingEmployee.designation || 'Employee'}</p>
              <p className="text-xs text-zinc-400">{viewingEmployee.department?.name || 'Unassigned'} · {viewingEmployee.employment_status}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-xs text-zinc-500">Employee ID</span><p className="font-[var(--font-mono)] font-medium text-white">{viewingEmployee.employee_id || '—'}</p></div>
            <div><span className="text-xs text-zinc-500">Phone</span><p className="font-medium text-white">{viewingEmployee.phone || '—'}</p></div>
            <div><span className="text-xs text-zinc-500">Joining Date</span><p className="font-medium text-white">{formatShortDate(viewingEmployee.joining_date, timezone)}</p></div>
            <div><span className="text-xs text-zinc-500">Role</span><p className="font-medium capitalize text-white">{viewingEmployee.role}</p></div>
            <div className="col-span-2">
              <span className="text-xs text-zinc-500">Assigned Schedule</span>
              <p className="font-medium text-white">
                {viewingEmployee.schedule
                  ? `${viewingEmployee.schedule.name} (${formatTimeOfDay(viewingEmployee.schedule.start_time)} – ${formatTimeOfDay(viewingEmployee.schedule.end_time)})`
                  : 'Default company schedule'}
              </p>
            </div>
          </div>
        </Modal>
      )}

      {deptModal && (
        <Modal
          title={deptModal.id ? 'Edit Department' : 'Create Department'}
          onClose={() => setDeptModal(null)}
          footer={
            <>
              <button type="button" onClick={() => setDeptModal(null)} className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-4 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06]">
                Cancel
              </button>
              <button type="submit" form="dept-form" disabled={saving} className="h-9 rounded-lg bg-orange-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Department'}
              </button>
            </>
          }
        >
          <form id="dept-form" className="space-y-4" onSubmit={handleDeptSubmit}>
            <div>
              <label className={LABEL_CLS}>Department name</label>
              <input className={INPUT_CLS} required value={deptModal.name} onChange={(e) => setDeptModal({ ...deptModal, name: e.target.value })} />
            </div>
            <div>
              <label className={LABEL_CLS}>Department head</label>
              <input className={INPUT_CLS} value={deptModal.head_name || ''} onChange={(e) => setDeptModal({ ...deptModal, head_name: e.target.value })} />
            </div>
            <div>
              <label className={LABEL_CLS}>Description</label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                value={deptModal.description || ''}
                onChange={(e) => setDeptModal({ ...deptModal, description: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
