import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, Download, Printer } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { fetchAttendanceRange } from '../../services/attendanceService';
import { fetchDepartments, fetchEmployees } from '../../services/employeeService';
import { fetchLeaveRequests } from '../../services/leaveService';
import { fetchHolidays } from '../../services/settingsService';
import { formatLeaveTypeLabel, formatStatusLabel } from '../../utils/constants';
import {
  countWorkingDays,
  exportToCsv,
  formatMinutes,
  formatShortDate,
  formatTime,
  getMonthBounds,
  minutesToDecimalHours,
  toDateKey,
} from '../../utils/date';

const REPORT_TYPES = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'employee', label: 'Employee-wise' },
  { id: 'department', label: 'Department-wise' },
  { id: 'leave', label: 'Leave' },
  { id: 'late', label: 'Late Arrival' },
  { id: 'hours', label: 'Working Hours' },
  { id: 'overtime', label: 'Overtime' },
];

export default function ReportsPage() {
  const { configured, schemaMissing, timezone } = useAuth();
  const todayKey = toDateKey(new Date(), timezone);
  const nowDate = new Date(`${todayKey}T12:00:00Z`);
  const defaultBounds = getMonthBounds(nowDate.getUTCFullYear(), nowDate.getUTCMonth());

  const [reportType, setReportType] = useState('monthly');
  const [startDate, setStartDate] = useState(defaultBounds.startDate);
  const [endDate, setEndDate] = useState(todayKey);
  const [filterEmployee, setFilterEmployee] = useState('all');
  const [filterDepartment, setFilterDepartment] = useState('all');

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [empList, deptList, attList, leaveList, holidayList] = await Promise.all([
        fetchEmployees(),
        fetchDepartments(),
        fetchAttendanceRange({ startDate, endDate }),
        fetchLeaveRequests(),
        fetchHolidays(Number(startDate.slice(0, 4))),
      ]);
      setEmployees(empList);
      setDepartments(deptList);
      setAttendance(attList);
      setLeaves(leaveList);
      setHolidays(holidayList);
    } catch (err) {
      setError(err?.message || 'Unable to load report data.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing, startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.holiday_date)), [holidays]);

  const filteredEmployees = useMemo(() => employees.filter((emp) => {
    if (filterEmployee !== 'all' && emp.id !== filterEmployee) return false;
    if (filterDepartment !== 'all' && emp.department_id !== filterDepartment) return false;
    return true;
  }), [employees, filterEmployee, filterDepartment]);

  const filteredAttendance = useMemo(() => attendance.filter((row) => {
    if (filterEmployee !== 'all' && row.employee_id !== filterEmployee) return false;
    if (filterDepartment !== 'all' && row.profile?.department_id !== filterDepartment) return false;
    return true;
  }), [attendance, filterEmployee, filterDepartment]);

  const filteredLeaves = useMemo(() => leaves.filter((row) => {
    if (row.start_date > endDate || row.end_date < startDate) return false;
    if (filterEmployee !== 'all' && row.employee_id !== filterEmployee) return false;
    if (filterDepartment !== 'all' && row.profile?.department_id !== filterDepartment) return false;
    return true;
  }), [leaves, startDate, endDate, filterEmployee, filterDepartment]);

  const employeeSummary = useMemo(() => filteredEmployees.map((emp) => {
    const workingDays = emp.schedule?.weekly_working_days || [1, 2, 3, 4, 5, 6];
    const scheduledDays = countWorkingDays(startDate, endDate, workingDays, holidaySet);
    const rows = filteredAttendance.filter((r) => r.employee_id === emp.id);
    let present = 0;
    let late = 0;
    let leave = 0;
    let minutes = 0;
    let overtime = 0;
    for (const r of rows) {
      minutes += Number(r.total_work_minutes || 0);
      overtime += Number(r.overtime_minutes || 0);
      if (r.status === 'present' || r.status === 'late') present += 1;
      else if (r.status === 'half_day') present += 0.5;
      else if (r.status === 'leave') leave += 1;
      if (r.is_late || r.status === 'late') late += 1;
    }
    const absent = Math.max(0, Math.round((scheduledDays - present - leave) * 10) / 10);
    const eligible = Math.max(0, scheduledDays - leave);
    const pct = eligible > 0 ? Math.min(100, Math.round((present / eligible) * 100)) : 0;
    return {
      employee: emp,
      scheduledDays,
      present,
      absent,
      late,
      leave,
      minutes,
      overtime,
      pct,
    };
  }), [filteredEmployees, filteredAttendance, startDate, endDate, holidaySet]);

  const departmentSummary = useMemo(() => {
    const map = new Map();
    for (const row of employeeSummary) {
      const deptName = row.employee.department?.name || 'Unassigned';
      if (!map.has(deptName)) {
        map.set(deptName, { name: deptName, employees: 0, present: 0, scheduled: 0, leave: 0, late: 0, minutes: 0, overtime: 0 });
      }
      const bucket = map.get(deptName);
      bucket.employees += 1;
      bucket.present += row.present;
      bucket.scheduled += row.scheduledDays;
      bucket.leave += row.leave;
      bucket.late += row.late;
      bucket.minutes += row.minutes;
      bucket.overtime += row.overtime;
    }
    return Array.from(map.values()).map((b) => {
      const eligible = Math.max(0, b.scheduled - b.leave);
      return { ...b, pct: eligible > 0 ? Math.min(100, Math.round((b.present / eligible) * 100)) : 0 };
    });
  }, [employeeSummary]);

  const reportPayload = useMemo(() => {
    if (reportType === 'leave') {
      return {
        headers: ['Employee', 'Department', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Status', 'Reason'],
        rows: filteredLeaves.map((r) => [
          r.profile?.full_name || 'Employee',
          r.profile?.department?.name || '—',
          formatLeaveTypeLabel(r.leave_type),
          r.start_date,
          r.end_date,
          r.number_of_days,
          r.status,
          r.reason,
        ]),
      };
    }

    if (reportType === 'department') {
      return {
        headers: ['Department', 'Employees', 'Present Days', 'Late Days', 'Leave Days', 'Work Hours', 'Overtime Hours', 'Attendance %'],
        rows: departmentSummary.map((d) => [
          d.name,
          d.employees,
          d.present,
          d.late,
          d.leave,
          minutesToDecimalHours(d.minutes),
          minutesToDecimalHours(d.overtime),
          `${d.pct}%`,
        ]),
      };
    }

    if (reportType === 'employee' || reportType === 'monthly' || reportType === 'weekly') {
      return {
        headers: ['Employee', 'Employee ID', 'Department', 'Scheduled Days', 'Present', 'Absent', 'Late', 'Leave', 'Work Hours', 'Overtime Hours', 'Attendance %'],
        rows: employeeSummary.map((s) => [
          s.employee.full_name || s.employee.email,
          s.employee.employee_id || '—',
          s.employee.department?.name || '—',
          s.scheduledDays,
          s.present,
          s.absent,
          s.late,
          s.leave,
          minutesToDecimalHours(s.minutes),
          minutesToDecimalHours(s.overtime),
          `${s.pct}%`,
        ]),
      };
    }

    let source = filteredAttendance;
    if (reportType === 'late') source = filteredAttendance.filter((r) => r.is_late || r.status === 'late');
    if (reportType === 'overtime') source = filteredAttendance.filter((r) => Number(r.overtime_minutes || 0) > 0);

    return {
      headers: ['Date', 'Employee', 'Department', 'Check In', 'Check Out', 'Work Hours', 'Overtime', 'Late (min)', 'Status'],
      rows: source.map((r) => [
        r.work_date,
        r.profile?.full_name || 'Employee',
        r.profile?.department?.name || '—',
        formatTime(r.check_in_at, timezone),
        formatTime(r.check_out_at, timezone),
        formatMinutes(r.total_work_minutes),
        formatMinutes(r.overtime_minutes),
        r.late_minutes || 0,
        formatStatusLabel(r.status),
      ]),
    };
  }, [reportType, filteredLeaves, departmentSummary, employeeSummary, filteredAttendance, timezone]);

  const chartData = useMemo(() => {
    if (reportType === 'department') {
      return departmentSummary.map((d) => ({ name: d.name, value: d.pct }));
    }
    return employeeSummary.slice(0, 12).map((s) => ({
      name: (s.employee.full_name || s.employee.email || 'Emp').split(' ')[0],
      value: reportType === 'overtime' ? Number(minutesToDecimalHours(s.overtime)) : reportType === 'hours' ? Number(minutesToDecimalHours(s.minutes)) : s.pct,
    }));
  }, [reportType, departmentSummary, employeeSummary]);

  const handleExport = () => {
    exportToCsv(`daily365-${reportType}-${startDate}-to-${endDate}.csv`, reportPayload.headers, reportPayload.rows);
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports & Analytics</h1>
          <p className="page-subtitle">Accurate metrics excluding company holidays and weekly offs · {formatShortDate(startDate, timezone)} to {formatShortDate(endDate, timezone)}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={15} /> Print Report
          </button>
          <button type="button" className="btn btn-primary" onClick={handleExport} disabled={reportPayload.rows.length === 0}>
            <Download size={15} /> Export CSV
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="tabs">
        {REPORT_TYPES.map((item) => (
          <button key={item.id} type="button" className={`tab-btn ${reportType === item.id ? 'active' : ''}`} onClick={() => setReportType(item.id)}>
            {item.label}
          </button>
        ))}
      </div>

      <section className="card" style={{ marginBottom: 20 }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <div className="form-group" style={{ width: 160 }}>
            <label htmlFor="rep-start">From</label>
            <input id="rep-start" type="date" className="input" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="form-group" style={{ width: 160 }}>
            <label htmlFor="rep-end">To</label>
            <input id="rep-end" type="date" className="input" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div className="form-group" style={{ minWidth: 180 }}>
            <label htmlFor="rep-emp">Employee</label>
            <select id="rep-emp" className="select" value={filterEmployee} onChange={(e) => setFilterEmployee(e.target.value)}>
              <option value="all">All employees</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name || e.email}</option>)}
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 170 }}>
            <label htmlFor="rep-dept">Department</label>
            <select id="rep-dept" className="select" value={filterDepartment} onChange={(e) => setFilterDepartment(e.target.value)}>
              <option value="all">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        </div>
      </section>

      {chartData.length > 0 && reportType !== 'leave' && (
        <section className="card" style={{ marginBottom: 20 }}>
          <div className="card-header">
            <h2 className="card-title">
              {reportType === 'overtime'
                ? 'Overtime Hours Comparison'
                : reportType === 'hours'
                  ? 'Total Working Hours Comparison'
                  : 'Attendance Percentage Overview'}
            </h2>
          </div>
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={{ stroke: '#e2e8f0' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
                <Bar dataKey="value" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="card">
        {loading ? (
          <div><div className="skeleton-row" /><div className="skeleton-row" /><div className="skeleton-row" /></div>
        ) : reportPayload.rows.length === 0 ? (
          <EmptyState icon={BarChart3} title="No data for selected report" description="Adjust the date range or filters to inspect attendance analytics." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {reportPayload.headers.map((h) => <th key={h}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {reportPayload.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="tabular">{cell}</td>
                    ))}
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
