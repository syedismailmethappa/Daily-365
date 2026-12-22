import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, Download, Printer } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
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

const inputCls =
  'w-full rounded-lg border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white outline-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20';
const labelCls = 'mb-1.5 block text-xs font-semibold text-zinc-300';

export default function ReportsPage() {
  const { configured, schemaMissing, timezone } = useAuth();
  const { toast } = useToast();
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

  const filteredEmployees = useMemo(
    () =>
      employees.filter((emp) => {
        if (filterEmployee !== 'all' && emp.id !== filterEmployee) return false;
        if (filterDepartment !== 'all' && emp.department_id !== filterDepartment) return false;
        return true;
      }),
    [employees, filterEmployee, filterDepartment],
  );

  const filteredAttendance = useMemo(
    () =>
      attendance.filter((row) => {
        if (filterEmployee !== 'all' && row.employee_id !== filterEmployee) return false;
        if (filterDepartment !== 'all' && row.profile?.department_id !== filterDepartment) return false;
        return true;
      }),
    [attendance, filterEmployee, filterDepartment],
  );

  const filteredLeaves = useMemo(
    () =>
      leaves.filter((row) => {
        if (row.start_date > endDate || row.end_date < startDate) return false;
        if (filterEmployee !== 'all' && row.employee_id !== filterEmployee) return false;
        if (filterDepartment !== 'all' && row.profile?.department_id !== filterDepartment) return false;
        return true;
      }),
    [leaves, startDate, endDate, filterEmployee, filterDepartment],
  );

  const employeeSummary = useMemo(
    () =>
      filteredEmployees.map((emp) => {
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
      }),
    [filteredEmployees, filteredAttendance, startDate, endDate, holidaySet],
  );

  const departmentSummary = useMemo(() => {
    const map = new Map();
    for (const row of employeeSummary) {
      const deptName = row.employee.department?.name || 'Unassigned';
      if (!map.has(deptName)) {
        map.set(deptName, {
          name: deptName,
          employees: 0,
          present: 0,
          scheduled: 0,
          leave: 0,
          late: 0,
          minutes: 0,
          overtime: 0,
        });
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

  const overviewStats = useMemo(() => {
    const totalPresent = employeeSummary.reduce((sum, s) => sum + s.present, 0);
    const totalMinutes = employeeSummary.reduce((sum, s) => sum + s.minutes, 0);
    const totalOvertime = employeeSummary.reduce((sum, s) => sum + s.overtime, 0);
    const avgPct =
      employeeSummary.length > 0
        ? Math.round(employeeSummary.reduce((sum, s) => sum + s.pct, 0) / employeeSummary.length)
        : 0;
    return { totalPresent, totalMinutes, totalOvertime, avgPct };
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
      value:
        reportType === 'overtime'
          ? Number(minutesToDecimalHours(s.overtime))
          : reportType === 'hours'
            ? Number(minutesToDecimalHours(s.minutes))
            : s.pct,
    }));
  }, [reportType, departmentSummary, employeeSummary]);

  const handleExport = () => {
    exportToCsv(`daily365-${reportType}-${startDate}-to-${endDate}.csv`, reportPayload.headers, reportPayload.rows);
    toast.success(`Exported ${reportPayload.rows.length} rows to CSV.`);
  };

  const chartUnit = reportType === 'overtime' || reportType === 'hours' ? 'h' : '%';

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Reports &amp; Analytics</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Attendance, hours, and leave metrics excluding company holidays ·{' '}
            <span className="tabular-nums font-medium text-zinc-200">
              {formatShortDate(startDate, timezone)} to {formatShortDate(endDate, timezone)}
            </span>
          </p>
        </div>
        <div className="no-print flex items-center gap-2.5">
          <button
            type="button"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/10 bg-[#0E0E10] px-3.5 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-white"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" /> Print Report
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={handleExport}
            disabled={reportPayload.rows.length === 0}
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}

      <div className="no-print mb-5 overflow-x-auto pb-1">
        <div className="inline-flex min-w-max rounded-xl border border-white/[0.08] bg-[#08080A] p-1">
          {REPORT_TYPES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all sm:text-[13px] ${
                reportType === item.id
                  ? 'bg-[#18181D] text-white ring-1 ring-white/10'
                  : 'text-zinc-400 hover:text-white'
              }`}
              onClick={() => setReportType(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <section className="no-print mb-5 rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="rep-start" className={labelCls}>From Date</label>
            <input
              id="rep-start"
              type="date"
              className={`${inputCls} tabular-nums`}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="rep-end" className={labelCls}>To Date</label>
            <input
              id="rep-end"
              type="date"
              className={`${inputCls} tabular-nums`}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="rep-emp" className={labelCls}>Employee</label>
            <select
              id="rep-emp"
              className={inputCls}
              value={filterEmployee}
              onChange={(e) => setFilterEmployee(e.target.value)}
            >
              <option value="all">All employees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.full_name || e.email}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rep-dept" className={labelCls}>Department</label>
            <select
              id="rep-dept"
              className={inputCls}
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value)}
            >
              <option value="all">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {!loading && configured && !schemaMissing && (
        <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4">
            <p className="text-xs font-medium text-zinc-400">Average Attendance</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-orange-400 tabular-nums">
              {overviewStats.avgPct}%
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4">
            <p className="text-xs font-medium text-zinc-400">Present Days Logged</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-white tabular-nums">
              {overviewStats.totalPresent}
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4">
            <p className="text-xs font-medium text-zinc-400">Total Work Hours</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-white tabular-nums">
              {minutesToDecimalHours(overviewStats.totalMinutes)}h
            </p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4">
            <p className="text-xs font-medium text-zinc-400">Total Overtime</p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-white tabular-nums">
              {minutesToDecimalHours(overviewStats.totalOvertime)}h
            </p>
          </div>
        </div>
      )}

      {chartData.length > 0 && reportType !== 'leave' && (
        <section className="mb-5 rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                {reportType === 'overtime'
                  ? 'Overtime Hours Comparison'
                  : reportType === 'hours'
                    ? 'Total Working Hours Comparison'
                    : 'Attendance Percentage Overview'}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                {reportType === 'department' ? 'Grouped by department' : 'Top employees in selected range'}
              </p>
            </div>
            <span className="text-xs font-medium text-zinc-500 tabular-nums">
              {chartData.length} {reportType === 'department' ? 'departments' : 'employees'}
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer>
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#a1a1aa' }}
                  axisLine={{ stroke: '#27272a' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#a1a1aa' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}${chartUnit}`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  formatter={(value) => [`${value}${chartUnit}`, reportType === 'overtime' ? 'Overtime' : reportType === 'hours' ? 'Hours' : 'Attendance']}
                  contentStyle={{
                    backgroundColor: '#141418',
                    borderRadius: 10,
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: '#f4f4f5',
                    fontSize: 12,
                  }}
                  itemStyle={{ color: '#e4e4e7' }}
                  labelStyle={{ color: '#a1a1aa', marginBottom: 4 }}
                />
                <Bar dataKey="value" fill="#f97316" radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E0E10]">
        {loading ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-white/[0.06]">
                <SkeletonRow cols={6} />
                <SkeletonRow cols={6} />
                <SkeletonRow cols={6} />
              </tbody>
            </table>
          </div>
        ) : reportPayload.rows.length === 0 ? (
          <EmptyState
            icon={BarChart3}
            title="No data for selected report"
            description="Adjust the date range, employee, or department filters to inspect attendance analytics."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#08080A]/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  {reportPayload.headers.map((h) => (
                    <th key={h} className="whitespace-nowrap px-4 py-3">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {reportPayload.rows.map((row, idx) => (
                  <tr key={idx} className="transition-colors hover:bg-white/[0.03]">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-4 py-3 tabular-nums ${
                          cIdx === 0 ? 'font-medium text-white' : 'text-zinc-300'
                        }`}
                      >
                        {cell}
                      </td>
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
