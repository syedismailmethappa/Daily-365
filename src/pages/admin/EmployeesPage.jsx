import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, Edit3, Plus, UserCheck, UserPlus, UserX, Users } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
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

export default function EmployeesPage() {
  const { configured, schemaMissing, timezone } = useAuth();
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
  const [success, setSuccess] = useState('');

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
    setError('');
    setSuccess('');
    try {
      const res = await inviteEmployee({
        ...inviteForm,
        department_id: inviteForm.department_id || null,
        work_schedule_id: inviteForm.work_schedule_id || null,
      });
      setInviteOpen(false);
      setInviteForm(EMPTY_INVITE);
      setSuccess(
        res?.emailResult?.sent
          ? `Invitation sent to ${inviteForm.email} with branded email notification.`
          : `Employee ${inviteForm.full_name} invited via Supabase Auth. (Configure Brevo Edge Function secrets to also send branded email templates.)`,
      );
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to invite employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = async (event) => {
    event.preventDefault();
    if (!editingEmployee) return;
    setSaving(true);
    setError('');
    setSuccess('');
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
      setSuccess('Employee profile updated.');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to update employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    const nextStatus = emp.employment_status === 'active' ? 'inactive' : 'active';
    setError('');
    setSuccess('');
    try {
      await updateEmployee(emp.id, { employment_status: nextStatus });
      setSuccess(`${emp.full_name} marked as ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to update employee status.');
    }
  };

  const handleDeptSubmit = async (event) => {
    event.preventDefault();
    if (!deptModal) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (deptModal.id) {
        await updateDepartment(deptModal.id, deptModal);
        setSuccess('Department updated.');
      } else {
        await createDepartment(deptModal);
        setSuccess('Department created.');
      }
      setDeptModal(null);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to save department.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDept = async (dept) => {
    setError('');
    setSuccess('');
    try {
      await deleteDepartment(dept.id);
      setSuccess(`Department "${dept.name}" removed.`);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to delete department.');
    }
  };

  return (
    <AppShell searchValue={searchTerm} onSearchChange={setSearchTerm}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Employees & Departments</h1>
          <p className="page-subtitle">Manage staff profiles, secure invitations, schedules, and departments</p>
        </div>
        <div className="page-actions">
          {tab === 'departments' ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setDeptModal({ name: '', description: '', head_name: '' })}
              disabled={!configured || schemaMissing}
            >
              <Plus size={16} /> Add Department
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setInviteOpen(true)}
              disabled={!configured || schemaMissing}
            >
              <UserPlus size={16} /> Invite Employee
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'employees' ? 'active' : ''}`} onClick={() => setTab('employees')}>
          Employees ({employees.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'departments' ? 'active' : ''}`} onClick={() => setTab('departments')}>
          Departments ({departments.length})
        </button>
      </div>

      {tab === 'employees' ? (
        <section className="card">
          <div className="filter-bar">
            <div className="form-group" style={{ minWidth: 180 }}>
              <label htmlFor="emp-filter-dept">Department</label>
              <select id="emp-filter-dept" className="select" value={filterDept} onChange={(e) => setFilterDept(e.target.value)}>
                <option value="all">All departments</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ minWidth: 150 }}>
              <label htmlFor="emp-filter-status">Status</label>
              <select id="emp-filter-status" className="select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="invited">Invited</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div><div className="skeleton-row" /><div className="skeleton-row" /><div className="skeleton-row" /></div>
          ) : filteredEmployees.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No employees found"
              description="Invite your first employee to start tracking attendance."
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setInviteOpen(true)} disabled={!configured || schemaMissing}>
                  <UserPlus size={14} /> Invite Employee
                </button>
              }
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Employee ID</th>
                    <th>Department</th>
                    <th>Schedule</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th className="num">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.map((emp) => (
                    <tr key={emp.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => setViewingEmployee(emp)}
                          style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer', color: '#0f172a', fontWeight: 600 }}
                        >
                          {emp.full_name || 'Unnamed'}
                        </button>
                        <div className="meta-inline">{emp.email}{emp.designation ? ` · ${emp.designation}` : ''}</div>
                      </td>
                      <td className="mono">{emp.employee_id || '—'}</td>
                      <td>{emp.department?.name || '—'}</td>
                      <td>{emp.schedule?.name || 'Default'}</td>
                      <td style={{ textTransform: 'capitalize' }}>{emp.role}</td>
                      <td>
                        <span
                          className="status-text"
                          style={{
                            color: emp.employment_status === 'active' ? '#16a34a' : emp.employment_status === 'invited' ? '#2563eb' : '#64748b',
                            textTransform: 'capitalize',
                          }}
                        >
                          {emp.employment_status}
                        </span>
                      </td>
                      <td className="num">
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingEmployee({ ...emp })}>
                            <Edit3 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleToggleStatus(emp)}
                            title={emp.employment_status === 'active' ? 'Deactivate' : 'Activate'}
                          >
                            {emp.employment_status === 'active' ? <UserX size={13} /> : <UserCheck size={13} />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="card">
          {departments.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No departments created"
              description="Organize your employees into departments for filtering and reporting."
            />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Head</th>
                    <th>Description</th>
                    <th className="num">Employees</th>
                    <th className="num">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((dept) => {
                    const count = employees.filter((e) => e.department_id === dept.id).length;
                    return (
                      <tr key={dept.id}>
                        <td style={{ fontWeight: 600 }}>{dept.name}</td>
                        <td>{dept.head_name || '—'}</td>
                        <td>{dept.description || '—'}</td>
                        <td className="num tabular">{count}</td>
                        <td className="num">
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDeptModal({ ...dept })}>
                              Edit
                            </button>
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDeleteDept(dept)}>
                              Delete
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
          onClose={() => setInviteOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setInviteOpen(false)}>Cancel</button>
              <button type="submit" form="invite-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Sending invite...' : 'Send Invitation'}
              </button>
            </>
          }
        >
          <p className="meta-inline" style={{ marginTop: 0, marginBottom: 14 }}>
            Invitations are created securely through the <code>invite-employee</code> Supabase Edge Function without exposing service credentials in the browser.
          </p>
          <form id="invite-form" className="form-grid" onSubmit={handleInviteSubmit}>
            <div className="form-group">
              <label htmlFor="inv-name">Full name</label>
              <input id="inv-name" className="input" required value={inviteForm.full_name} onChange={(e) => setInviteForm({ ...inviteForm, full_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label htmlFor="inv-email">Work email</label>
              <input id="inv-email" type="email" className="input" required value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label htmlFor="inv-id">Employee ID</label>
              <input id="inv-id" className="input" placeholder="EMP-001" value={inviteForm.employee_id} onChange={(e) => setInviteForm({ ...inviteForm, employee_id: e.target.value })} />
            </div>
            <div className="form-group">
              <label htmlFor="inv-phone">Phone number</label>
              <input id="inv-phone" className="input" value={inviteForm.phone} onChange={(e) => setInviteForm({ ...inviteForm, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label htmlFor="inv-desig">Designation</label>
              <input id="inv-desig" className="input" value={inviteForm.designation} onChange={(e) => setInviteForm({ ...inviteForm, designation: e.target.value })} />
            </div>
            <div className="form-group">
              <label htmlFor="inv-join">Joining date</label>
              <input id="inv-join" type="date" className="input" value={inviteForm.joining_date} onChange={(e) => setInviteForm({ ...inviteForm, joining_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label htmlFor="inv-dept">Department</label>
              <select id="inv-dept" className="select" value={inviteForm.department_id} onChange={(e) => setInviteForm({ ...inviteForm, department_id: e.target.value })}>
                <option value="">Unassigned</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="inv-sched">Work schedule</label>
              <select id="inv-sched" className="select" value={inviteForm.work_schedule_id} onChange={(e) => setInviteForm({ ...inviteForm, work_schedule_id: e.target.value })}>
                <option value="">Default schedule</option>
                {schedules.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="inv-role">Role</label>
              <select id="inv-role" className="select" value={inviteForm.role} onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value })}>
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
              <button type="button" className="btn btn-secondary" onClick={() => setEditingEmployee(null)}>Cancel</button>
              <button type="submit" form="edit-emp-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </>
          }
        >
          <form id="edit-emp-form" className="form-grid" onSubmit={handleEditSubmit}>
            <div className="form-group">
              <label>Full name</label>
              <input className="input" required value={editingEmployee.full_name || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, full_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Employee ID</label>
              <input className="input" value={editingEmployee.employee_id || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, employee_id: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Phone number</label>
              <input className="input" value={editingEmployee.phone || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, phone: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Designation</label>
              <input className="input" value={editingEmployee.designation || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, designation: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Department</label>
              <select className="select" value={editingEmployee.department_id || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, department_id: e.target.value })}>
                <option value="">Unassigned</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Work schedule</label>
              <select className="select" value={editingEmployee.work_schedule_id || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, work_schedule_id: e.target.value })}>
                <option value="">Default schedule</option>
                {schedules.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label>Joining date</label>
              <input type="date" className="input" value={editingEmployee.joining_date || ''} onChange={(e) => setEditingEmployee({ ...editingEmployee, joining_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Employment status</label>
              <select className="select" value={editingEmployee.employment_status} onChange={(e) => setEditingEmployee({ ...editingEmployee, employment_status: e.target.value })}>
                <option value="active">Active</option>
                <option value="invited">Invited</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="form-group">
              <label>Role</label>
              <select className="select" value={editingEmployee.role} onChange={(e) => setEditingEmployee({ ...editingEmployee, role: e.target.value })}>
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
          onClose={() => setViewingEmployee(null)}
          footer={
            <button type="button" className="btn btn-primary" onClick={() => { setEditingEmployee({ ...viewingEmployee }); setViewingEmployee(null); }}>
              Edit Profile
            </button>
          }
        >
          <div className="form-grid" style={{ fontSize: 13 }}>
            <div><span className="meta-inline">Employee ID</span><div className="mono" style={{ fontWeight: 600 }}>{viewingEmployee.employee_id || '—'}</div></div>
            <div><span className="meta-inline">Email</span><div style={{ fontWeight: 600 }}>{viewingEmployee.email || '—'}</div></div>
            <div><span className="meta-inline">Phone</span><div style={{ fontWeight: 600 }}>{viewingEmployee.phone || '—'}</div></div>
            <div><span className="meta-inline">Department</span><div style={{ fontWeight: 600 }}>{viewingEmployee.department?.name || '—'}</div></div>
            <div><span className="meta-inline">Designation</span><div style={{ fontWeight: 600 }}>{viewingEmployee.designation || '—'}</div></div>
            <div><span className="meta-inline">Joining Date</span><div style={{ fontWeight: 600 }}>{formatShortDate(viewingEmployee.joining_date, timezone)}</div></div>
            <div><span className="meta-inline">Role</span><div style={{ fontWeight: 600, textTransform: 'capitalize' }}>{viewingEmployee.role}</div></div>
            <div><span className="meta-inline">Status</span><div style={{ fontWeight: 600, textTransform: 'capitalize' }}>{viewingEmployee.employment_status}</div></div>
            <div className="form-group full">
              <span className="meta-inline">Assigned Schedule</span>
              <div style={{ fontWeight: 600 }}>
                {viewingEmployee.schedule
                  ? `${viewingEmployee.schedule.name} (${formatTimeOfDay(viewingEmployee.schedule.start_time)} – ${formatTimeOfDay(viewingEmployee.schedule.end_time)})`
                  : 'Default company schedule'}
              </div>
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
              <button type="button" className="btn btn-secondary" onClick={() => setDeptModal(null)}>Cancel</button>
              <button type="submit" form="dept-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Department'}
              </button>
            </>
          }
        >
          <form id="dept-form" className="form-grid" onSubmit={handleDeptSubmit}>
            <div className="form-group full">
              <label>Department name</label>
              <input className="input" required value={deptModal.name} onChange={(e) => setDeptModal({ ...deptModal, name: e.target.value })} />
            </div>
            <div className="form-group full">
              <label>Department head</label>
              <input className="input" value={deptModal.head_name || ''} onChange={(e) => setDeptModal({ ...deptModal, head_name: e.target.value })} />
            </div>
            <div className="form-group full">
              <label>Description</label>
              <textarea className="textarea" value={deptModal.description || ''} onChange={(e) => setDeptModal({ ...deptModal, description: e.target.value })} />
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
