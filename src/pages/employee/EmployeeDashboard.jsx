import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Clock, Loader2, LogIn, LogOut } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import { SkeletonCard } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  checkInEmployee,
  checkOutEmployee,
  fetchAttendanceRange,
  fetchOpenShift,
} from '../../services/attendanceService';
import { fetchLeaveRequests } from '../../services/leaveService';
import { fetchHolidays } from '../../services/settingsService';
import { ATTENDANCE_STATUS, formatLeaveTypeLabel, formatStatusLabel } from '../../utils/constants';
import {
  countWorkingDays,
  formatDisplayDate,
  formatMinutes,
  formatShortDate,
  formatTime,
  formatTimeOfDay,
  getMonthBounds,
  toDateKey,
} from '../../utils/date';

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

export default function EmployeeDashboard() {
  const { user, profile, companySettings, configured, schemaMissing, timezone } = useAuth();
  const { toast } = useToast();
  const [clock, setClock] = useState(new Date());
  const todayKey = toDateKey(clock, timezone);
  const nowDate = new Date(`${todayKey}T12:00:00Z`);
  const year = nowDate.getUTCFullYear();
  const monthIndex = nowDate.getUTCMonth();
  const { startDate, endDate } = getMonthBounds(year, monthIndex);

  const [monthRecords, setMonthRecords] = useState([]);
  const [openShift, setOpenShift] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing || !user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [attList, activeShift, leaveList, holidayList] = await Promise.all([
        fetchAttendanceRange({ startDate, endDate, employeeId: user.id }),
        fetchOpenShift(user.id),
        fetchLeaveRequests({ employeeId: user.id }),
        fetchHolidays(year),
      ]);
      setMonthRecords(attList);
      setOpenShift(activeShift);
      setLeaves(leaveList);
      setHolidays(holidayList);
    } catch (err) {
      setError(err?.message || 'Unable to load your attendance dashboard.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing, user?.id, startDate, endDate, year]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const todayRecord = useMemo(
    () => monthRecords.find((row) => row.work_date === todayKey) || null,
    [monthRecords, todayKey],
  );

  const activeShift = openShift || (todayRecord?.check_in_at && !todayRecord?.check_out_at ? todayRecord : null);
  const completedToday = Boolean(todayRecord?.check_in_at && todayRecord?.check_out_at && !activeShift);

  const metrics = useMemo(() => {
    const holidaySet = new Set(holidays.map((h) => h.holiday_date));
    const workingDays = profile?.schedule?.weekly_working_days || [1, 2, 3, 4, 5, 6];
    const effectiveEnd = endDate < todayKey ? endDate : todayKey;
    const scheduledDays = effectiveEnd >= startDate ? countWorkingDays(startDate, effectiveEnd, workingDays, holidaySet) : 0;

    let presentDays = 0;
    let approvedLeaveDays = 0;
    let lateDays = 0;
    let totalMinutes = 0;

    for (const row of monthRecords) {
      totalMinutes += Number(row.total_work_minutes || 0);
      if (row.status === 'present' || row.status === 'late') presentDays += 1;
      else if (row.status === 'half_day') presentDays += 0.5;
      else if (row.status === 'leave') approvedLeaveDays += 1;
      if (row.status === 'late' || row.is_late) lateDays += 1;
    }

    const absentDays = Math.max(0, Math.round((scheduledDays - presentDays - approvedLeaveDays) * 10) / 10);
    const eligible = Math.max(0, scheduledDays - approvedLeaveDays);
    const pct = eligible > 0 ? Math.min(100, Math.round((presentDays / eligible) * 100)) : 0;
    const pendingLeaves = leaves.filter((item) => item.status === 'pending').length;

    return { presentDays, absentDays, approvedLeaveDays, lateDays, totalMinutes, pct, pendingLeaves, scheduledDays };
  }, [monthRecords, holidays, profile?.schedule?.weekly_working_days, startDate, endDate, todayKey, leaves]);

  const handleAttendanceAction = async () => {
    setSubmitting(true);
    setError('');
    try {
      if (activeShift) {
        const res = await checkOutEmployee();
        toast.success(`Checked out at ${formatTime(res.check_out_at, timezone)} · ${formatMinutes(res.total_work_minutes)} worked.`);
      } else {
        const res = await checkInEmployee();
        toast.success(`Checked in at ${formatTime(res.check_in_at, timezone)}.`);
      }
      await loadData();
    } catch (err) {
      const msg = err?.message || 'Unable to record attendance.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'there';
  const orgName = companySettings?.company_name || 'Employee Portal';
  const scheduleLabel = profile?.schedule
    ? `${profile.schedule.name} · ${formatTimeOfDay(profile.schedule.start_time)} – ${formatTimeOfDay(profile.schedule.end_time)}`
    : 'Standard Schedule · 09:30 AM – 06:30 PM';

  return (
    <AppShell pageTitle="Dashboard">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            {getGreeting(timezone)}, {displayName.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {orgName} · {formatDisplayDate(clock, timezone)} · {scheduleLabel}
          </p>
        </div>
        <Link
          to="/leave"
          className="inline-flex h-9 w-fit items-center gap-2 rounded-lg border border-white/10 bg-[#0E0E10] px-4 text-[13px] font-semibold text-zinc-200 hover:bg-white/[0.06] transition-colors"
        >
          <CalendarDays className="h-4 w-4 text-orange-400" />
          Apply for Leave
        </Link>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      {/* Prominent Attendance Action Card */}
      <section className="mb-6 flex flex-col justify-between gap-6 rounded-2xl border border-orange-500/25 bg-gradient-to-br from-[#0E0E10] via-[#12100E] to-[#1F1006] p-6 sm:p-7 text-white lg:flex-row lg:items-center">
        <div>
          <p className="text-xs font-semibold text-orange-400">Today's attendance</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
            {completedToday
              ? 'Attendance completed'
              : activeShift
                ? 'Currently checked in'
                : 'Ready to start your day?'}
          </h2>
          <p className="mt-1.5 text-sm text-zinc-300">
            {todayRecord
              ? `Status: ${formatStatusLabel(todayRecord.status)}`
              : activeShift
                ? `Shift started ${formatShortDate(activeShift.work_date, timezone)}`
                : 'Timestamps are captured securely in UTC on the server.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-6 text-sm">
            <div>
              <span className="block text-xs text-zinc-400">Check-in</span>
              <span className="font-[var(--font-mono)] font-semibold text-white tabular-nums">
                {formatTime((activeShift || todayRecord)?.check_in_at, timezone)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-zinc-400">Check-out</span>
              <span className="font-[var(--font-mono)] font-semibold text-white tabular-nums">
                {formatTime(todayRecord?.check_out_at, timezone)}
              </span>
            </div>
            <div>
              <span className="block text-xs text-zinc-400">Working hours</span>
              <span className="font-[var(--font-mono)] font-semibold text-white tabular-nums">
                {formatMinutes(todayRecord?.total_work_minutes)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
          <div className="font-[var(--font-mono)] text-3xl font-semibold tracking-tight text-white tabular-nums">
            {new Intl.DateTimeFormat('en-IN', {
              timeZone: timezone,
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true,
            }).format(clock)}
          </div>
          {completedToday ? (
            <button
              type="button"
              disabled
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-500/90 px-6 text-sm font-semibold text-zinc-950 cursor-default"
            >
              <CheckCircle2 className="h-4 w-4" /> ATTENDANCE COMPLETED
            </button>
          ) : activeShift ? (
            <button
              type="button"
              onClick={handleAttendanceAction}
              disabled={submitting || !configured || schemaMissing}
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-red-500 px-7 text-sm font-semibold text-white shadow-lg shadow-red-950/40 hover:bg-red-400 transition-colors disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
              {submitting ? 'Recording...' : 'CHECK OUT'}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleAttendanceAction}
              disabled={submitting || !configured || schemaMissing}
              className="inline-flex h-12 items-center gap-2 rounded-xl bg-orange-500 px-7 text-sm font-semibold text-zinc-950 shadow-lg shadow-orange-950/40 hover:bg-orange-400 transition-colors disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
              {submitting ? 'Recording...' : 'CHECK IN'}
            </button>
          )}
        </div>
      </section>

      {/* KPI cards */}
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
              <span className="text-[13px] font-medium text-zinc-400">Monthly Attendance</span>
              <p className="mt-2.5 text-3xl font-bold text-orange-400 tabular-nums">{metrics.pct}%</p>
              <p className="mt-1 text-xs text-zinc-500">{metrics.scheduledDays} scheduled days</p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 transition-colors hover:border-white/15">
              <span className="text-[13px] font-medium text-zinc-400">Present Days</span>
              <p className="mt-2.5 text-3xl font-bold text-emerald-400 tabular-nums">{metrics.presentDays}</p>
              <p className="mt-1 text-xs text-zinc-500">{metrics.lateDays} late · {formatMinutes(metrics.totalMinutes)} total</p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 transition-colors hover:border-white/15">
              <span className="text-[13px] font-medium text-zinc-400">Absent Days</span>
              <p className="mt-2.5 text-3xl font-bold text-red-400 tabular-nums">{metrics.absentDays}</p>
              <p className="mt-1 text-xs text-zinc-500">{metrics.approvedLeaveDays} approved leave day(s)</p>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 transition-colors hover:border-white/15">
              <span className="text-[13px] font-medium text-zinc-400">Pending Leave Requests</span>
              <p className="mt-2.5 text-3xl font-bold text-amber-400 tabular-nums">{metrics.pendingLeaves}</p>
              <Link to="/leave" className="mt-1 inline-block text-xs font-medium text-orange-400 hover:text-orange-300">
                View leave balance →
              </Link>
            </div>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Recent attendance</h2>
            <Link to="/attendance" className="text-xs font-semibold text-orange-400 hover:text-orange-300">Open calendar</Link>
          </div>
          {monthRecords.length === 0 ? (
            <EmptyState icon={Clock} title="No records this month" description="Check in above to start recording your monthly attendance." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-zinc-500">
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3">Check In</th>
                    <th className="py-2.5 pr-3">Check Out</th>
                    <th className="py-2.5 pr-3 text-right">Hours</th>
                    <th className="py-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {monthRecords.slice(0, 7).map((row) => (
                    <tr key={row.id} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 pr-3 font-medium text-white tabular-nums whitespace-nowrap">{formatShortDate(row.work_date, timezone)}</td>
                      <td className="py-2.5 pr-3 font-[var(--font-mono)] text-xs text-zinc-300 tabular-nums whitespace-nowrap">{formatTime(row.check_in_at, timezone)}</td>
                      <td className="py-2.5 pr-3 font-[var(--font-mono)] text-xs text-zinc-300 tabular-nums whitespace-nowrap">{formatTime(row.check_out_at, timezone)}</td>
                      <td className="py-2.5 pr-3 text-right font-[var(--font-mono)] text-xs text-zinc-200 tabular-nums whitespace-nowrap">{formatMinutes(row.total_work_minutes)}</td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <span className="text-xs font-semibold" style={{ color: ATTENDANCE_STATUS[row.status]?.color }}>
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

        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[15px] font-semibold text-white">Recent leave requests</h2>
            <Link to="/leave" className="text-xs font-semibold text-orange-400 hover:text-orange-300">View all</Link>
          </div>
          {leaves.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No leave requests yet" description="Submit a leave request whenever you need time off." />
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {leaves.slice(0, 5).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
                  <div>
                    <p className="text-sm font-medium text-white">{formatLeaveTypeLabel(item.leave_type)}</p>
                    <p className="text-xs text-zinc-400 tabular-nums">
                      {formatShortDate(item.start_date, timezone)} – {formatShortDate(item.end_date, timezone)} · {item.number_of_days}d
                    </p>
                  </div>
                  <span
                    className="text-xs font-semibold capitalize"
                    style={{
                      color: item.status === 'approved' ? '#4ade80' : item.status === 'rejected' ? '#f87171' : '#fbbf24',
                    }}
                  >
                    {item.status}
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
