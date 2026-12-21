import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Clock, LogIn, LogOut } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import { useAuth } from '../../context/AuthContext';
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

export default function EmployeeDashboard() {
  const { user, profile, configured, schemaMissing, timezone } = useAuth();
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
  const [success, setSuccess] = useState('');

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

  // Active shift could be today OR an overnight shift from yesterday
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

    return {
      presentDays,
      absentDays,
      approvedLeaveDays,
      lateDays,
      totalMinutes,
      pct,
      pendingLeaves,
      scheduledDays,
    };
  }, [monthRecords, holidays, profile?.schedule?.weekly_working_days, startDate, endDate, todayKey, leaves]);

  const handleAttendanceAction = async () => {
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      if (activeShift) {
        const res = await checkOutEmployee();
        setSuccess(`Checked out at ${formatTime(res.check_out_at, timezone)}. Total working hours: ${formatMinutes(res.total_work_minutes)}.`);
      } else {
        const res = await checkInEmployee();
        setSuccess(`Checked in at ${formatTime(res.check_in_at, timezone)}. Have a productive day!`);
      }
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to record attendance.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayName = profile?.full_name || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Employee';
  const scheduleLabel = profile?.schedule
    ? `${profile.schedule.name} (${formatTimeOfDay(profile.schedule.start_time)} – ${formatTimeOfDay(profile.schedule.end_time)})`
    : 'Standard Schedule (09:30 AM – 06:30 PM)';

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {displayName}</h1>
          <p className="page-subtitle">{formatDisplayDate(clock, timezone)} · {scheduleLabel}</p>
        </div>
        <div className="page-actions">
          <Link to="/leave" className="btn btn-secondary">
            <CalendarDays size={16} /> Apply for Leave
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <section className="checkin-hero">
        <div>
          <h2>
            {completedToday
              ? 'Today’s attendance is complete'
              : activeShift
                ? 'You are currently checked in'
                : 'Ready to start your workday?'}
          </h2>
          <p>
            {todayRecord
              ? `Status: ${formatStatusLabel(todayRecord.status)}`
              : activeShift
                ? `Active shift started on ${formatShortDate(activeShift.work_date, timezone)}`
                : 'Your attendance timestamp is recorded securely on the server.'}
          </p>
          <div className="checkin-meta-row">
            <span>Check-in: <strong className="mono">{formatTime((activeShift || todayRecord)?.check_in_at, timezone)}</strong></span>
            <span>Check-out: <strong className="mono">{formatTime(todayRecord?.check_out_at, timezone)}</strong></span>
            <span>Working Hours: <strong className="mono">{formatMinutes(todayRecord?.total_work_minutes)}</strong></span>
          </div>
        </div>

        <div className="checkin-actions">
          <div className="checkin-clock">
            {new Intl.DateTimeFormat('en-IN', {
              timeZone: timezone,
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
              hour12: true,
            }).format(clock)}
          </div>
          {completedToday ? (
            <button type="button" className="btn btn-success btn-lg" disabled>
              <CheckCircle2 size={18} /> ATTENDANCE COMPLETED
            </button>
          ) : activeShift ? (
            <button
              type="button"
              className="btn btn-danger btn-lg"
              onClick={handleAttendanceAction}
              disabled={submitting || !configured || schemaMissing}
            >
              <LogOut size={18} /> {submitting ? 'Recording...' : 'CHECK OUT'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={handleAttendanceAction}
              disabled={submitting || !configured || schemaMissing}
            >
              <LogIn size={18} /> {submitting ? 'Recording...' : 'CHECK IN'}
            </button>
          )}
        </div>
      </section>

      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Monthly Attendance</span>
          <span className="stat-value">{loading ? '—' : `${metrics.pct}%`}</span>
          <span className="stat-note">{metrics.scheduledDays} scheduled days</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Present Days</span>
          <span className="stat-value" style={{ color: '#16a34a' }}>{loading ? '—' : metrics.presentDays}</span>
          <span className="stat-note">{metrics.lateDays} late arrival(s)</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Absent Days</span>
          <span className="stat-value" style={{ color: '#dc2626' }}>{loading ? '—' : metrics.absentDays}</span>
          <span className="stat-note">Excluding holidays & offs</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Approved Leave Days</span>
          <span className="stat-value" style={{ color: '#2563eb' }}>{loading ? '—' : metrics.approvedLeaveDays}</span>
          <span className="stat-note">This month</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Pending Leave Requests</span>
          <span className="stat-value" style={{ color: '#b45309' }}>{loading ? '—' : metrics.pendingLeaves}</span>
          <span className="stat-note">Awaiting admin review</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Monthly Work Hours</span>
          <span className="stat-value">{loading ? '—' : formatMinutes(metrics.totalMinutes)}</span>
          <span className="stat-note">Net after break deduction</span>
        </div>
      </div>

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Attendance</h2>
            <Link to="/attendance" className="meta-inline" style={{ color: '#2563eb', fontWeight: 600 }}>Open calendar</Link>
          </div>
          {monthRecords.length === 0 ? (
            <EmptyState icon={Clock} title="No records this month" description="Use the Check In button above to record today’s attendance." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Check In</th>
                    <th>Check Out</th>
                    <th className="num">Hours</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {monthRecords.slice(0, 7).map((row) => (
                    <tr key={row.id}>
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

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Leave Requests</h2>
            <Link to="/leave" className="meta-inline" style={{ color: '#2563eb', fontWeight: 600 }}>View all</Link>
          </div>
          {leaves.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No leave requests yet" description="Submit a leave application whenever you need time off." />
          ) : (
            <div>
              {leaves.slice(0, 5).map((item) => (
                <div key={item.id} className="list-item">
                  <div>
                    <div style={{ fontWeight: 600 }}>{formatLeaveTypeLabel(item.leave_type)}</div>
                    <div className="meta-inline">
                      {formatShortDate(item.start_date, timezone)} to {formatShortDate(item.end_date, timezone)} · {item.number_of_days}d
                    </div>
                  </div>
                  <span
                    className="status-text"
                    style={{
                      color: item.status === 'approved' ? '#16a34a' : item.status === 'rejected' ? '#dc2626' : '#b45309',
                      textTransform: 'capitalize',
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
