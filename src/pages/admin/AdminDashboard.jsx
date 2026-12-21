import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarDays, Clock, FileBarChart2, UserPlus, Users } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { fetchAttendanceRange } from '../../services/attendanceService';
import { fetchDepartments, fetchEmployees } from '../../services/employeeService';
import { fetchLeaveRequests, reviewLeaveRequest } from '../../services/leaveService';
import { fetchHolidays } from '../../services/settingsService';
import { ATTENDANCE_STATUS, formatLeaveTypeLabel, formatStatusLabel } from '../../utils/constants';
import {
  countWorkingDays,
  formatMinutes,
  formatShortDate,
  formatTime,
  getMonthBounds,
  toDateKey,
} from '../../utils/date';

const PIE_COLORS = ['#16a34a', '#b45309', '#dc2626', '#2563eb'];

export default function AdminDashboard() {
  const { configured, schemaMissing, timezone } = useAuth();
  const todayKey = toDateKey(new Date(), timezone);
  const nowDate = new Date(`${todayKey}T12:00:00Z`);
  const defaultYear = nowDate.getUTCFullYear();
  const defaultMonth = nowDate.getUTCMonth();

  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [selectedMonth, setSelectedMonth] = useState(`${defaultYear}-${String(defaultMonth + 1).padStart(2, '0')}`);
  const [filterEmployee, setFilterEmployee] = useState('all');
  const [filterDepartment, setFilterDepartment] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [monthAttendance, setMonthAttendance] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [reviewingId, setReviewingId] = useState(null);

  const [yearNum, monthNum] = selectedMonth.split('-').map(Number);
  const { startDate, endDate, daysInMonth } = getMonthBounds(yearNum, monthNum - 1);

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [empList, deptList, attList, holidayList, leaveList] = await Promise.all([
        fetchEmployees(),
        fetchDepartments(),
        fetchAttendanceRange({ startDate, endDate }),
        fetchHolidays(yearNum),
        fetchLeaveRequests({ status: 'pending' }),
      ]);
      setEmployees(empList);
      setDepartments(deptList);
      setMonthAttendance(attList);
      setHolidays(holidayList);
      setPendingLeaves(leaveList);
    } catch (err) {
      setError(err?.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing, startDate, endDate, yearNum]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeEmployees = useMemo(
    () => employees.filter((emp) => emp.employment_status === 'active'),
    [employees],
  );

  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.holiday_date)), [holidays]);

  const dayRecords = useMemo(
    () => monthAttendance.filter((row) => row.work_date === selectedDate),
    [monthAttendance, selectedDate],
  );

  const stats = useMemo(() => {
    const totalEmployees = activeEmployees.length;
    const byEmp = new Map(dayRecords.map((row) => [row.employee_id, row]));
    let presentCount = 0;
    let lateCount = 0;
    let leaveCount = 0;
    let halfDayCount = 0;

    for (const emp of activeEmployees) {
      const rec = byEmp.get(emp.id);
      if (!rec) continue;
      if (rec.status === 'present') presentCount += 1;
      else if (rec.status === 'late') {
        presentCount += 1;
        lateCount += 1;
      } else if (rec.status === 'half_day') {
        presentCount += 1;
        halfDayCount += 1;
      } else if (rec.status === 'leave') {
        leaveCount += 1;
      }
    }

    const absentCount = Math.max(0, totalEmployees - presentCount - leaveCount);
    const eligible = Math.max(0, totalEmployees - leaveCount);
    const attendancePct = eligible > 0 ? Math.round((presentCount / eligible) * 100) : 0;

    // Month-level working day average
    const effectiveEnd = endDate < todayKey ? endDate : todayKey;
    const scheduledDays = effectiveEnd >= startDate ? countWorkingDays(startDate, effectiveEnd, [1, 2, 3, 4, 5, 6], holidaySet) : 0;

    return {
      totalEmployees,
      presentCount,
      absentCount,
      leaveCount,
      lateCount,
      halfDayCount,
      attendancePct,
      scheduledDays,
    };
  }, [activeEmployees, dayRecords, startDate, endDate, todayKey, holidaySet]);

  const overviewPieData = useMemo(() => [
    { name: 'Present (On Time)', value: Math.max(0, stats.presentCount - stats.lateCount) },
    { name: 'Late', value: stats.lateCount },
    { name: 'Absent', value: stats.absentCount },
    { name: 'On Leave', value: stats.leaveCount },
  ].filter((item) => item.value > 0), [stats]);

  const monthlyBarData = useMemo(() => {
    const grouped = new Map();
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${selectedMonth}-${String(d).padStart(2, '0')}`;
      grouped.set(key, { day: String(d), present: 0, late: 0, leave: 0 });
    }
    for (const row of monthAttendance) {
      const bucket = grouped.get(row.work_date);
      if (!bucket) continue;
      if (row.status === 'present' || row.status === 'half_day') bucket.present += 1;
      else if (row.status === 'late') bucket.late += 1;
      else if (row.status === 'leave') bucket.leave += 1;
    }
    return Array.from(grouped.values());
  }, [monthAttendance, selectedMonth, daysInMonth]);

  const recentActivity = useMemo(
    () => monthAttendance
      .filter((row) => row.check_in_at)
      .slice()
      .sort((a, b) => new Date(b.check_in_at) - new Date(a.check_in_at))
      .slice(0, 6),
    [monthAttendance],
  );

  const filteredTableRows = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return monthAttendance.filter((row) => {
      if (selectedDate && row.work_date !== selectedDate && filterStatus === 'all' && filterEmployee === 'all') {
        return false;
      }
      if (filterEmployee !== 'all' && row.employee_id !== filterEmployee) return false;
      if (filterDepartment !== 'all' && row.profile?.department_id !== filterDepartment) return false;
      if (filterStatus !== 'all' && row.status !== filterStatus) return false;
      if (query) {
        const hay = `${row.profile?.full_name || ''} ${row.profile?.employee_id || ''} ${row.profile?.department?.name || ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [monthAttendance, selectedDate, filterEmployee, filterDepartment, filterStatus, searchTerm]);

  const handleQuickReview = async (leaveRequest, decision) => {
    setReviewingId(leaveRequest.id);
    setActionMessage('');
    setError('');
    try {
      await reviewLeaveRequest({ leaveRequest, decision, comment: '' });
      setActionMessage(`Leave request for ${leaveRequest.profile?.full_name || 'employee'} ${decision}.`);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to update leave request.');
    } finally {
      setReviewingId(null);
    }
  };

  return (
    <AppShell searchValue={searchTerm} onSearchChange={setSearchTerm}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Dashboard</h1>
          <p className="page-subtitle">Live company attendance overview · {timezone}</p>
        </div>
        <div className="page-actions">
          <Link to="/employees?invite=1" className="btn btn-primary">
            <UserPlus size={16} /> Invite Employee
          </Link>
          <Link to="/reports" className="btn btn-secondary">
            <FileBarChart2 size={16} /> Reports
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {actionMessage && <div className="alert alert-success">{actionMessage}</div>}

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Employees</span>
          <span className="stat-value">{loading ? '—' : stats.totalEmployees}</span>
          <span className="stat-note">Active staff records</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Present Today</span>
          <span className="stat-value" style={{ color: '#16a34a' }}>{loading ? '—' : stats.presentCount}</span>
          <span className="stat-note">{formatShortDate(selectedDate, timezone)}</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Absent Today</span>
          <span className="stat-value" style={{ color: '#dc2626' }}>{loading ? '—' : stats.absentCount}</span>
          <span className="stat-note">Not checked in</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Employees on Leave</span>
          <span className="stat-value" style={{ color: '#2563eb' }}>{loading ? '—' : stats.leaveCount}</span>
          <span className="stat-note">Approved leave</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Late Arrivals</span>
          <span className="stat-value" style={{ color: '#b45309' }}>{loading ? '—' : stats.lateCount}</span>
          <span className="stat-note">Past threshold</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Attendance Percentage</span>
          <span className="stat-value">{loading ? '—' : `${stats.attendancePct}%`}</span>
          <span className="stat-note">{stats.scheduledDays} scheduled days this month</span>
        </div>
      </div>

      <div className="grid-main-side">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Monthly Attendance Trend</h2>
              <p className="card-subtitle">Daily present, late, and leave counts for {selectedMonth}</p>
            </div>
            <input
              type="month"
              className="input"
              style={{ width: 165 }}
              value={selectedMonth}
              onChange={(event) => {
                setSelectedMonth(event.target.value);
                if (!event.target.value) return;
                setSelectedDate(`${event.target.value}-01`);
              }}
              aria-label="Filter month"
            />
          </div>
          {monthAttendance.length === 0 && !loading ? (
            <EmptyState
              icon={Clock}
              title="No attendance records for this month"
              description="Attendance activity will appear here as employees check in."
            />
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <BarChart data={monthlyBarData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={{ stroke: '#e2e8f0' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  <Bar dataKey="present" name="Present" stackId="a" fill="#2563eb" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="late" name="Late" stackId="a" fill="#d97706" />
                  <Bar dataKey="leave" name="On Leave" stackId="a" fill="#64748b" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Attendance Overview</h2>
              <p className="card-subtitle">Status distribution for {formatShortDate(selectedDate, timezone)}</p>
            </div>
          </div>
          {overviewPieData.length === 0 ? (
            <EmptyState icon={Users} title="No employees tracked yet" description="Invite employees to start tracking daily attendance." />
          ) : (
            <div>
              <div style={{ width: '100%', height: 195 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={overviewPieData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={78} paddingAngle={2}>
                      {overviewPieData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
                {overviewPieData.map((item, idx) => (
                  <div key={item.name} style={{ display: 'flex', justifyContent: 'space-between', color: '#475569' }}>
                    <span>
                      <span style={{ display: 'inline-block', width: 9, height: 9, borderRadius: 2, background: PIE_COLORS[idx % PIE_COLORS.length], marginRight: 6 }} />
                      {item.name}
                    </span>
                    <strong className="tabular">{item.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Check-in Activity</h2>
            <Link to="/attendance" className="meta-inline" style={{ color: '#2563eb', fontWeight: 600 }}>View all</Link>
          </div>
          {recentActivity.length === 0 ? (
            <EmptyState icon={Clock} title="No recent check-ins" description="Check-ins will be listed in real time." />
          ) : (
            <div>
              {recentActivity.map((item) => (
                <div key={item.id} className="list-item">
                  <div>
                    <div style={{ fontWeight: 600 }}>{item.profile?.full_name || 'Employee'}</div>
                    <div className="meta-inline">
                      {item.profile?.department?.name || 'Unassigned'} · {formatShortDate(item.work_date, timezone)}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="mono" style={{ fontSize: 13 }}>{formatTime(item.check_in_at, timezone)}</div>
                    <span className="status-text" style={{ color: ATTENDANCE_STATUS[item.status]?.color }}>
                      {formatStatusLabel(item.status)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Pending Leave Requests</h2>
            <Link to="/leave" className="meta-inline" style={{ color: '#2563eb', fontWeight: 600 }}>Manage all</Link>
          </div>
          {pendingLeaves.length === 0 ? (
            <EmptyState icon={CalendarDays} title="All caught up" description="No pending leave requests awaiting review." />
          ) : (
            <div>
              {pendingLeaves.slice(0, 5).map((req) => (
                <div key={req.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{req.profile?.full_name || 'Employee'}</div>
                    <div className="meta-inline">
                      {formatLeaveTypeLabel(req.leave_type)} · {req.number_of_days}d · {formatShortDate(req.start_date, timezone)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-success btn-sm"
                      disabled={reviewingId === req.id}
                      onClick={() => handleQuickReview(req, 'approved')}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={reviewingId === req.id}
                      onClick={() => handleQuickReview(req, 'rejected')}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Employee Attendance</h2>
            <p className="card-subtitle">Filter attendance records by date, employee, department, or status</p>
          </div>
        </div>

        <div className="filter-bar">
          <div className="form-group" style={{ width: 165 }}>
            <label htmlFor="dash-date">Date</label>
            <input id="dash-date" type="date" className="input" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
          </div>
          <div className="form-group" style={{ minWidth: 170 }}>
            <label htmlFor="dash-emp">Employee</label>
            <select id="dash-emp" className="select" value={filterEmployee} onChange={(e) => setFilterEmployee(e.target.value)}>
              <option value="all">All employees</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.full_name || emp.email}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 160 }}>
            <label htmlFor="dash-dept">Department</label>
            <select id="dash-dept" className="select" value={filterDepartment} onChange={(e) => setFilterDepartment(e.target.value)}>
              <option value="all">All departments</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>{dept.name}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 150 }}>
            <label htmlFor="dash-status">Status</label>
            <select id="dash-status" className="select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="all">All statuses</option>
              {Object.entries(ATTENDANCE_STATUS).map(([key, item]) => (
                <option key={key} value={key}>{item.label}</option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div>
            <div className="skeleton-row" />
            <div className="skeleton-row" />
            <div className="skeleton-row" />
          </div>
        ) : filteredTableRows.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching attendance records"
            description="Adjust filters or select another date to view records."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th className="num">Work Hours</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredTableRows.slice(0, 50).map((row) => (
                  <tr key={row.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{row.profile?.full_name || 'Employee'}</div>
                      <div className="meta-inline">{row.profile?.employee_id || row.profile?.email}</div>
                    </td>
                    <td>{row.profile?.department?.name || '—'}</td>
                    <td className="tabular">{formatShortDate(row.work_date, timezone)}</td>
                    <td className="mono">{formatTime(row.check_in_at, timezone)}</td>
                    <td className="mono">{formatTime(row.check_out_at, timezone)}</td>
                    <td className="num mono">{formatMinutes(row.total_work_minutes)}</td>
                    <td>
                      <span className="status-text" style={{ color: ATTENDANCE_STATUS[row.status]?.color }}>
                        {formatStatusLabel(row.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}
