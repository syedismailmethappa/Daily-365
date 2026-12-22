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

const INPUT_CLS = 'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/12';
const LABEL_CLS = 'block text-xs font-medium text-slate-700 mb-1.5';

function Avatar({ name, url }) {
  const initials = (name || 'U').split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || 'U';
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-semibold text-indigo-700 overflow-hidden ring-1 ring-indigo-100">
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Employees & Departments</h1>
          <p className="mt-1 text-sm text-slate-500">Manage staff profiles, secure invitations, schedules, and department teams</p>
        </div>
        {tab === 'departments' ? (
          <button
            type="button"
            disabled={!configured || schemaMissing}
            onClick={() => setDeptModal({ name: '', description: '', head_name: '' })}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-[13px] font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" /> Add Department
          </button>
        ) : (
          <button
            type="button"
            disabled={!configured || schemaMissing}
            onClick={() => setInviteOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-[13px] font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 disabled:opacity-60 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" /> Add Employee
          </button>
        )}
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}

      <div className="mb-5 inline-flex items-center gap-1 rounded-xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setTab('employees')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'employees' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Employees ({employees.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('departments')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'departments' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Departments ({departments.length})
        </button>
      </div>

      {tab === 'employees' ? (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              aria-label="Filter department"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 outline-none focus:border-indigo-600"
            >
              <option value="all">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Filter status"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 outline-none focus:border-indigo-600"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="invited">Invited</option>
              <option value="inactive">Inactive</option>
            </select>
            <span className="ml-auto text-xs text-slate-500 tabular-nums">
              {filteredEmployees.length} record(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-slate-50/80 text-xs font-medium text-slate-500 border-b border-slate-200">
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
              <tbody className="divide-y divide-slate-100">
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
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                          >
                            <UserPlus className="h-3.5 w-3.5" /> Invite Employee
                          </button>
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={emp.full_name || emp.email} url={emp.avatar_url} />
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setViewingEmployee(emp)}
                              className="font-semibold text-slate-900 hover:text-indigo-600 transition-colors text-left"
                            >
                              {emp.full_name || 'Unnamed'}
                            </button>
                            <p className="truncate text-xs text-slate-500">{emp.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-slate-600 whitespace-nowrap">{emp.employee_id || '—'}</td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{emp.department?.name || '—'}</td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{emp.designation || '—'}</td>
                      <td className="px-4 py-3 capitalize text-slate-600 whitespace-nowrap">{emp.role}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className="text-xs font-semibold capitalize"
                          style={{
                            color: emp.employment_status === 'active' ? '#16a34a' : emp.employment_status === 'invited' ? '#4f46e5' : '#64748b',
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
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(emp)}
                            title={emp.employment_status === 'active' ? 'Deactivate' : 'Activate'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900"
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
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {departments.length === 0 ? (
            <EmptyState icon={Building2} title="No departments created" description="Organize employees into departments for filtering and reporting." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-slate-50/80 text-xs font-medium text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Head</th>
                    <th className="px-4 py-3">Description</th>
                    <th className="px-4 py-3 text-right">Employees</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {departments.map((dept) => {
                    const count = employees.filter((e) => e.department_id === dept.id).length;
                    return (
                      <tr key={dept.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-semibold text-slate-900">{dept.name}</td>
                        <td className="px-4 py-3 text-slate-600">{dept.head_name || '—'}</td>
                        <td className="px-4 py-3 text-slate-500">{dept.description || '—'}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">{count}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDeptModal({ ...dept })}
                              className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDept(dept)}
                              aria-label="Delete department"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-red-50 hover:text-red-600 hover:border-red-200"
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
              <button type="button" onClick={() => setInviteOpen(false)} className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" form="invite-form" disabled={saving} className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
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
              <button type="button" onClick={() => setEditingEmployee(null)} className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" form="edit-emp-form" disabled={saving} className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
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
              className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Edit Profile
            </button>
          }
        >
          <div className="mb-5 flex items-center gap-3.5">
            <Avatar name={viewingEmployee.full_name || viewingEmployee.email} url={viewingEmployee.avatar_url} />
            <div>
              <p className="text-sm font-semibold text-slate-900">{viewingEmployee.designation || 'Employee'}</p>
              <p className="text-xs text-slate-500">{viewingEmployee.department?.name || 'Unassigned'} · {viewingEmployee.employment_status}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-xs text-slate-500">Employee ID</span><p className="font-[var(--font-mono)] font-medium text-slate-900">{viewingEmployee.employee_id || '—'}</p></div>
            <div><span className="text-xs text-slate-500">Phone</span><p className="font-medium text-slate-900">{viewingEmployee.phone || '—'}</p></div>
            <div><span className="text-xs text-slate-500">Joining Date</span><p className="font-medium text-slate-900">{formatShortDate(viewingEmployee.joining_date, timezone)}</p></div>
            <div><span className="text-xs text-slate-500">Role</span><p className="font-medium capitalize text-slate-900">{viewingEmployee.role}</p></div>
            <div className="col-span-2">
              <span className="text-xs text-slate-500">Assigned Schedule</span>
              <p className="font-medium text-slate-900">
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
              <button type="button" onClick={() => setDeptModal(null)} className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Cancel
              </button>
              <button type="submit" form="dept-form" disabled={saving} className="h-9 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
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
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/12"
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
