import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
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
import {
  Activity,
  BarChart3,
  CalendarDays,
  Check,
  Clock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import { SkeletonBlock, SkeletonCard } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchAttendanceRange, fetchAuditLogs } from '../../services/attendanceService';
import { fetchDepartments, fetchEmployees } from '../../services/employeeService';
import { fetchLeaveRequests, reviewLeaveRequest } from '../../services/leaveService';
import { ATTENDANCE_STATUS, formatLeaveTypeLabel, formatStatusLabel } from '../../utils/constants';
import {
  formatDateTime,
  formatDisplayDate,
  formatShortDate,
  formatTime,
  getMonthBounds,
  toDateKey,
} from '../../utils/date';

const DEPT_COLORS = ['#f97316', '#fb923c', '#22c55e', '#f59e0b', '#a1a1aa', '#ea580c'];

function getGreeting(timeZone) {
  try {
    const hour = Number(
      new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hour12: false }).format(new Date()),
    );
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  } catch {
    return 'Welcome back';
  }
}

export default function AdminDashboard() {
  const { profile, companySettings, configured, schemaMissing, timezone } = useAuth();
  const { toast } = useToast();
  const todayKey = toDateKey(new Date(), timezone);
  const nowDate = new Date(`${todayKey}T12:00:00Z`);
  const defaultYear = nowDate.getUTCFullYear();
  const defaultMonth = nowDate.getUTCMonth();
  const { startDate, endDate, daysInMonth } = getMonthBounds(defaultYear, defaultMonth);
  const monthPrefix = `${defaultYear}-${String(defaultMonth + 1).padStart(2, '0')}`;

  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [monthAttendance, setMonthAttendance] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reviewingId, setReviewingId] = useState(null);

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [empList, deptList, attList, allLeaves, logs] = await Promise.all([
        fetchEmployees(),
        fetchDepartments(),
        fetchAttendanceRange({ startDate, endDate }),
        fetchLeaveRequests(),
        fetchAuditLogs(8).catch(() => []),
      ]);
      setEmployees(empList);
      setDepartments(deptList);
      setMonthAttendance(attList);
      setLeaveRequests(allLeaves);
      setAuditLogs(logs);
    } catch (err) {
      setError(err?.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing, startDate, endDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeEmployees = useMemo(
    () => employees.filter((emp) => emp.employment_status === 'active'),
    [employees],
  );

  const pendingLeaves = useMemo(
    () => leaveRequests.filter((item) => item.status === 'pending'),
    [leaveRequests],
  );

  const upcomingLeaves = useMemo(
    () => leaveRequests
      .filter((item) => item.status === 'approved' && item.end_date >= todayKey)
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 5),
    [leaveRequests, todayKey],
  );

  const todayStats = useMemo(() => {
    const todayRows = monthAttendance.filter((row) => row.work_date === todayKey);
    const byEmp = new Map(todayRows.map((r) => [r.employee_id, r]));
    let present = 0;
    let late = 0;
    let onLeave = 0;
    for (const emp of activeEmployees) {
      const rec = byEmp.get(emp.id);
      if (!rec) continue;
      if (rec.status === 'present' || rec.status === 'half_day') present += 1;
      else if (rec.status === 'late') {
        present += 1;
        late += 1;
      } else if (rec.status === 'leave') onLeave += 1;
    }
    const absent = Math.max(0, activeEmployees.length - present - onLeave);
    const eligible = Math.max(0, activeEmployees.length - onLeave);
    const rate = eligible > 0 ? Math.round((present / eligible) * 100) : 0;
    return {
      total: activeEmployees.length,
      present,
      absent,
      late,
      onLeave,
      rate,
      pendingCount: pendingLeaves.length,
    };
  }, [activeEmployees, monthAttendance, todayKey, pendingLeaves.length]);

  const weeklyChartData = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(`${todayKey}T12:00:00Z`);
      d.setUTCDate(d.getUTCDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(d);
      const dayRows = monthAttendance.filter((r) => r.work_date === key);
      days.push({
        day: label,
        present: dayRows.filter((r) => r.status === 'present' || r.status === 'half_day').length,
        late: dayRows.filter((r) => r.status === 'late').length,
        leave: dayRows.filter((r) => r.status === 'leave').length,
      });
    }
    return days;
  }, [monthAttendance, todayKey]);

  const trendChartData = useMemo(() => {
    const buckets = [];
    for (let d = 1; d <= Math.min(daysInMonth, Number(todayKey.slice(8, 10)) || daysInMonth); d += 1) {
      const key = `${monthPrefix}-${String(d).padStart(2, '0')}`;
      const rows = monthAttendance.filter((r) => r.work_date === key);
      const present = rows.filter((r) => ['present', 'late', 'half_day'].includes(r.status)).length;
      buckets.push({ day: String(d), attendance: present });
    }
    return buckets;
  }, [monthAttendance, monthPrefix, daysInMonth, todayKey]);

  const departmentChartData = useMemo(() => {
    const counts = new Map();
    for (const emp of activeEmployees) {
      const name = departments.find((d) => d.id === emp.department_id)?.name || 'Unassigned';
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [activeEmployees, departments]);

  const recentActivity = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return monthAttendance
      .filter((row) => row.check_in_at)
      .filter((row) => {
        if (!q) return true;
        return `${row.profile?.full_name || ''} ${row.profile?.department?.name || ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => new Date(b.check_in_at) - new Date(a.check_in_at))
      .slice(0, 6);
  }, [monthAttendance, searchTerm]);

  const handleQuickReview = async (leaveRequest, decision) => {
    setReviewingId(leaveRequest.id);
    try {
      await reviewLeaveRequest({ leaveRequest, decision, comment: '' });
      toast.success(`Leave request ${decision} for ${leaveRequest.profile?.full_name || 'employee'}.`);
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to update leave request.');
    } finally {
      setReviewingId(null);
    }
  };

  const displayName = profile?.full_name?.split(' ')[0] || 'Admin';
  const orgName = companySettings?.company_name || 'Employee Portal';

  return (
    <AppShell pageTitle="Dashboard" searchValue={searchTerm} onSearchChange={setSearchTerm}>
      {/* Welcome header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {getGreeting(timezone)}, {displayName}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {orgName} · {formatDisplayDate(new Date(), timezone)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/reports"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-[#0E0E10] px-4 text-[13px] font-semibold text-zinc-200 hover:bg-white/[0.06] transition-colors whitespace-nowrap"
          >
            <BarChart3 className="h-4 w-4 text-zinc-400" />
            Reports
          </Link>
          <Link
            to="/employees?invite=1"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-orange-500 px-4 text-[13px] font-semibold text-zinc-950 shadow-sm shadow-orange-500/20 hover:bg-orange-400 transition-colors whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" />
            Invite Employee
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      {/* 4 Primary KPI Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          <>
            <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 transition-colors hover:border-white/15">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-zinc-400">Total Employees</span>
                <Users className="h-4 w-4 text-orange-400" />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">{todayStats.total}</p>
              <p className="mt-1 text-xs text-zinc-500">{departments.length} department(s)</p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 transition-colors hover:border-white/15">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-zinc-400">Present Today</span>
                <Clock className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-emerald-400 tabular-nums">{todayStats.present}</p>
              <p className="mt-1 text-xs text-zinc-500">{todayStats.late} late · {todayStats.rate}% attendance</p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 transition-colors hover:border-white/15">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-zinc-400">Absent Today</span>
                <Users className="h-4 w-4 text-red-400" />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-red-400 tabular-nums">{todayStats.absent}</p>
              <p className="mt-1 text-xs text-zinc-500">{todayStats.onLeave} on approved leave</p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 transition-colors hover:border-white/15">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-zinc-400">Pending Leave Requests</span>
                <CalendarDays className="h-4 w-4 text-amber-400" />
              </div>
              <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">{todayStats.pendingCount}</p>
              <Link to="/leave" className="mt-1 inline-block text-xs font-medium text-orange-400 hover:text-orange-300">
                Review requests →
              </Link>
            </div>
          </>
        )}
      </div>

      {/* Charts row 1: Weekly Attendance + Department Distribution */}
      <div className="mb-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold text-white">Weekly attendance overview</h2>
              <p className="text-xs text-zinc-400">Last 7 days breakdown across active employees</p>
            </div>
          </div>
          {loading ? (
            <SkeletonBlock height="h-[250px]" />
          ) : monthAttendance.length === 0 ? (
            <EmptyState icon={Clock} title="No weekly attendance yet" description="Charts will populate automatically once employees check in." />
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer>
                <BarChart data={weeklyChartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#a1a1aa' }} axisLine={{ stroke: '#27272a' }} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#a1a1aa' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                    contentStyle={{ backgroundColor: '#141418', borderRadius: 10, border: '1px solid rgba(255,255,255,0.1)', color: '#f4f4f5', fontSize: 12 }}
                    itemStyle={{ color: '#e4e4e7' }}
                    labelStyle={{ color: '#a1a1aa', marginBottom: 4 }}
                  />
                  <Bar dataKey="present" name="Present" stackId="a" fill="#f97316" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="late" name="Late" stackId="a" fill="#f59e0b" />
                  <Bar dataKey="leave" name="On leave" stackId="a" fill="#52525b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
          <div className="mb-4">
            <h2 className="text-[15px] font-semibold text-white">Department distribution</h2>
            <p className="text-xs text-zinc-400">Active headcount by team</p>
          </div>
          {loading ? (
            <SkeletonBlock height="h-[250px]" />
          ) : departmentChartData.length === 0 ? (
            <EmptyState icon={Users} title="No departments yet" description="Add employees and departments to see team distribution." />
          ) : (
            <div>
              <div className="h-[180px] w-full">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={departmentChartData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={74} paddingAngle={3} stroke="#0E0E10">
                      {departmentChartData.map((entry, idx) => (
                        <Cell key={entry.name} fill={DEPT_COLORS[idx % DEPT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#141418', borderRadius: 10, border: '1px solid rgba(255,255,255,0.1)', color: '#f4f4f5', fontSize: 12 }}
                      itemStyle={{ color: '#e4e4e7' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2 text-xs">
                {departmentChartData.slice(0, 5).map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-zinc-400">
                    <span className="flex items-center gap-2 truncate">
                      <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ backgroundColor: DEPT_COLORS[idx % DEPT_COLORS.length] }} />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="font-semibold text-white tabular-nums">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Trends line chart */}
      <section className="mb-6 rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-white">Employee attendance trends</h2>
            <p className="text-xs text-zinc-400">Daily active check-ins throughout {monthPrefix}</p>
          </div>
          <Link to="/reports" className="text-xs font-semibold text-orange-400 hover:text-orange-300">
            Open full analytics →
          </Link>
        </div>
        {loading ? (
          <SkeletonBlock height="h-[220px]" />
        ) : trendChartData.length === 0 ? (
          <EmptyState icon={Activity} title="No trend data yet" description="Daily check-in trends will appear once records exist for this month." />
        ) : (
          <div className="h-[220px] w-full">
            <ResponsiveContainer>
              <AreaChart data={trendChartData} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="orangeTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#a1a1aa' }} axisLine={{ stroke: '#27272a' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#a1a1aa' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ stroke: '#3f3f46' }}
                  contentStyle={{ backgroundColor: '#141418', borderRadius: 10, border: '1px solid rgba(255,255,255,0.1)', color: '#f4f4f5', fontSize: 12 }}
                  itemStyle={{ color: '#e4e4e7' }}
                  labelStyle={{ color: '#a1a1aa', marginBottom: 4 }}
                />
                <Area type="monotone" dataKey="attendance" name="Checked in" stroke="#f97316" strokeWidth={2} fill="url(#orangeTrend)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Bottom 2x2 operational panels */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Pending approvals */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Pending approvals</h2>
            <Link to="/leave" className="text-xs font-semibold text-orange-400 hover:text-orange-300">View all</Link>
          </div>
          {pendingLeaves.length === 0 ? (
            <EmptyState icon={CalendarDays} title="All caught up" description="No leave requests waiting for review." />
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {pendingLeaves.slice(0, 5).map((req) => (
                <div key={req.id} className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{req.profile?.full_name || 'Employee'}</p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      {formatLeaveTypeLabel(req.leave_type)} · {req.number_of_days}d · {formatShortDate(req.start_date, timezone)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={reviewingId === req.id}
                      onClick={() => handleQuickReview(req, 'approved')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      disabled={reviewingId === req.id}
                      onClick={() => handleQuickReview(req, 'rejected')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06] disabled:opacity-60"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent attendance activity */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Recent attendance activity</h2>
            <Link to="/attendance" className="text-xs font-semibold text-orange-400 hover:text-orange-300">Open log</Link>
          </div>
          {recentActivity.length === 0 ? (
            <EmptyState icon={Clock} title="No recent check-ins" description="Live employee check-ins will appear here." />
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {recentActivity.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{item.profile?.full_name || 'Employee'}</p>
                    <p className="text-xs text-zinc-400">
                      {item.profile?.department?.name || 'Unassigned'} · {formatShortDate(item.work_date, timezone)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-[var(--font-mono)] text-xs font-medium text-zinc-100 tabular-nums">
                      {formatTime(item.check_in_at, timezone)}
                    </p>
                    <span className="text-xs font-semibold" style={{ color: ATTENDANCE_STATUS[item.status]?.color }}>
                      {formatStatusLabel(item.status)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming leaves */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Upcoming leaves</h2>
            <Link to="/leave" className="text-xs font-semibold text-orange-400 hover:text-orange-300">Calendar</Link>
          </div>
          {upcomingLeaves.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No upcoming leaves" description="Approved future leave schedules will be listed here." />
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {upcomingLeaves.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{item.profile?.full_name || 'Employee'}</p>
                    <p className="text-xs text-zinc-400">{formatLeaveTypeLabel(item.leave_type)}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-zinc-300 tabular-nums">
                    {formatShortDate(item.start_date, timezone)} · {item.number_of_days}d
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent employee activities (audit logs) */}
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Recent employee activities</h2>
            <Link to="/attendance" className="text-xs font-semibold text-orange-400 hover:text-orange-300">Audit log</Link>
          </div>
          {auditLogs.length === 0 ? (
            <EmptyState icon={Activity} title="No activity logs yet" description="Actions such as check-ins, leave updates, and edits appear here." />
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {auditLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">
                      {log.actor?.full_name || log.actor?.email || 'System'}
                    </p>
                    <p className="text-xs text-zinc-400 capitalize">
                      {String(log.action || '').replace(/_/g, ' ')}
                    </p>
                  </div>
                  <span className="shrink-0 font-[var(--font-mono)] text-[11px] text-zinc-500 tabular-nums">
                    {formatDateTime(log.created_at, timezone)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
