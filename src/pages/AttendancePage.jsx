import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Edit3, History, Loader2, LogIn, LogOut } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import AttendanceCalendar from '../components/common/AttendanceCalendar';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { SkeletonRow } from '../components/common/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  adminUpsertAttendance,
  checkInEmployee,
  checkOutEmployee,
  fetchAttendanceRange,
  fetchAuditLogs,
  fetchOpenShift,
} from '../services/attendanceService';
import { fetchEmployees } from '../services/employeeService';
import { fetchHolidays } from '../services/settingsService';
import { ATTENDANCE_STATUS, formatStatusLabel } from '../utils/constants';
import {
  formatDateTime,
  formatMinutes,
  formatShortDate,
  formatTime,
  getMonthBounds,
  localDateTimeToUtcIso,
  toDateKey,
  utcIsoToLocalTimeInput,
} from '../utils/date';

const INPUT_CLS = 'h-10 w-full rounded-lg border border-white/10 bg-[#08080A] px-3 text-sm text-white outline-none transition-all focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20';

export default function AttendancePage() {
  const { user, profile, isAdmin, configured, schemaMissing, timezone } = useAuth();
  const { toast } = useToast();
  const todayKey = toDateKey(new Date(), timezone);
  const todayDate = new Date(`${todayKey}T12:00:00Z`);

  const [tab, setTab] = useState('calendar');
  const [year, setYear] = useState(todayDate.getUTCFullYear());
  const [monthIndex, setMonthIndex] = useState(todayDate.getUTCMonth());
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const [employees, setEmployees] = useState([]);
  const [records, setRecords] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [openShift, setOpenShift] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [correctionModal, setCorrectionModal] = useState(null);

  const { startDate, endDate } = getMonthBounds(year, monthIndex);
  const targetEmployeeId = isAdmin ? (selectedEmployeeId || user?.id) : user?.id;

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing || !user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [holidayList, empList, activeShift] = await Promise.all([
        fetchHolidays(year),
        isAdmin ? fetchEmployees() : Promise.resolve([]),
        fetchOpenShift(user.id),
      ]);
      setHolidays(holidayList);
      setEmployees(empList);
      setOpenShift(activeShift);

      const effectiveEmpId = isAdmin ? (selectedEmployeeId || user.id) : user.id;
      const attList = await fetchAttendanceRange({ startDate, endDate, employeeId: effectiveEmpId });
      setRecords(attList);

      if (isAdmin && tab === 'audit') {
        const logs = await fetchAuditLogs(60);
        setAuditLogs(logs);
      }
    } catch (err) {
      setError(err?.message || 'Unable to load attendance data.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing, user?.id, isAdmin, selectedEmployeeId, startDate, endDate, year, tab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const recordsByDate = useMemo(() => new Map(records.map((r) => [r.work_date, r])), [records]);
  const holidaysByDate = useMemo(() => new Map(holidays.map((h) => [h.holiday_date, h])), [holidays]);
  const selectedRecord = recordsByDate.get(selectedDate) || null;
  const selectedHoliday = holidaysByDate.get(selectedDate) || null;

  const monthTotals = useMemo(() => {
    let present = 0;
    let late = 0;
    let leave = 0;
    let totalMins = 0;
    for (const r of records) {
      totalMins += Number(r.total_work_minutes || 0);
      if (r.status === 'present' || r.status === 'half_day') present += 1;
      else if (r.status === 'late') { present += 1; late += 1; }
      else if (r.status === 'leave') leave += 1;
    }
    return { present, late, leave, totalMins };
  }, [records]);

  const selectedEmployeeObj = isAdmin
    ? employees.find((e) => e.id === targetEmployeeId) || profile
    : profile;
  const workingDays = selectedEmployeeObj?.schedule?.weekly_working_days || [1, 2, 3, 4, 5, 6];

  const handlePrevMonth = () => {
    if (monthIndex === 0) { setYear((y) => y - 1); setMonthIndex(11); }
    else setMonthIndex((m) => m - 1);
  };
  const handleNextMonth = () => {
    if (monthIndex === 11) { setYear((y) => y + 1); setMonthIndex(0); }
    else setMonthIndex((m) => m + 1);
  };

  const handleQuickAction = async () => {
    setSaving(true);
    try {
      if (openShift) {
        const res = await checkOutEmployee();
        toast.success(`Checked out at ${formatTime(res.check_out_at, timezone)} · ${formatMinutes(res.total_work_minutes)}.`);
      } else {
        const res = await checkInEmployee();
        toast.success(`Checked in at ${formatTime(res.check_in_at, timezone)}.`);
      }
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to record attendance.');
    } finally {
      setSaving(false);
    }
  };

  const openCorrection = (dateKey, rec) => {
    setCorrectionModal({
      employeeId: targetEmployeeId,
      workDate: dateKey,
      checkInTime: rec?.check_in_at ? utcIsoToLocalTimeInput(rec.check_in_at, timezone) : '',
      checkOutTime: rec?.check_out_at ? utcIsoToLocalTimeInput(rec.check_out_at, timezone) : '',
      status: rec?.status || 'present',
      notes: rec?.notes || '',
    });
  };

  const handleCorrectionSubmit = async (event) => {
    event.preventDefault();
    if (!correctionModal) return;
    setSaving(true);
    try {
      await adminUpsertAttendance({
        employeeId: correctionModal.employeeId,
        workDate: correctionModal.workDate,
        checkInAt: correctionModal.checkInTime ? localDateTimeToUtcIso(correctionModal.workDate, correctionModal.checkInTime, timezone) : null,
        checkOutAt: correctionModal.checkOutTime ? localDateTimeToUtcIso(correctionModal.workDate, correctionModal.checkOutTime, timezone) : null,
        status: correctionModal.status,
        notes: correctionModal.notes,
      });
      toast.success(`Attendance updated for ${correctionModal.workDate} and recorded in audit trail.`);
      setCorrectionModal(null);
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to save attendance correction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell pageTitle="Attendance">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Attendance</h1>
          <p className="mt-1 text-sm text-zinc-400">Monthly calendar, shift timestamps (UTC stored · {timezone} displayed)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <select
              value={targetEmployeeId || ''}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              aria-label="Inspect employee attendance"
              className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-3 text-[13px] text-zinc-200 outline-none focus:border-orange-500"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name || emp.email}{emp.employee_id ? ` (${emp.employee_id})` : ''}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleQuickAction}
            disabled={saving || !configured || schemaMissing}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-[13px] font-semibold transition-colors disabled:opacity-60 whitespace-nowrap ${
              openShift ? 'bg-red-500 text-white hover:bg-red-400' : 'bg-orange-500 text-zinc-950 hover:bg-orange-400'
            }`}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : openShift ? <LogOut className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {openShift ? 'Check Out' : 'Check In'}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      {/* Summary strip */}
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4">
          <span className="text-xs font-medium text-zinc-400">Present Days</span>
          <p className="mt-1 text-2xl font-bold text-emerald-400 tabular-nums">{monthTotals.present}</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4">
          <span className="text-xs font-medium text-zinc-400">Late Arrivals</span>
          <p className="mt-1 text-2xl font-bold text-amber-400 tabular-nums">{monthTotals.late}</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4">
          <span className="text-xs font-medium text-zinc-400">Approved Leave</span>
          <p className="mt-1 text-2xl font-bold text-orange-400 tabular-nums">{monthTotals.leave}</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-4">
          <span className="text-xs font-medium text-zinc-400">Net Work Hours</span>
          <p className="mt-1 text-2xl font-bold text-white font-[var(--font-mono)] tabular-nums">{formatMinutes(monthTotals.totalMins)}</p>
        </div>
      </div>

      <div className="mb-5 inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#08080A] p-1">
        <button type="button" onClick={() => setTab('calendar')} className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${tab === 'calendar' ? 'bg-[#18181D] text-white ring-1 ring-white/10' : 'text-zinc-400 hover:text-white'}`}>
          Calendar View
        </button>
        <button type="button" onClick={() => setTab('history')} className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${tab === 'history' ? 'bg-[#18181D] text-white ring-1 ring-white/10' : 'text-zinc-400 hover:text-white'}`}>
          History Table ({records.length})
        </button>
        {isAdmin && (
          <button type="button" onClick={() => setTab('audit')} className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${tab === 'audit' ? 'bg-[#18181D] text-white ring-1 ring-white/10' : 'text-zinc-400 hover:text-white'}`}>
            Audit Log
          </button>
        )}
      </div>

      {tab === 'calendar' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
          <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
            <AttendanceCalendar
              year={year}
              monthIndex={monthIndex}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              recordsByDate={recordsByDate}
              holidaysByDate={holidaysByDate}
              weeklyWorkingDays={workingDays}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              todayKey={todayKey}
            />
          </section>

          <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5 h-fit">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-white">{formatShortDate(selectedDate, timezone)}</h2>
                <p className="text-xs text-zinc-400">{selectedEmployeeObj?.full_name || 'Employee'}</p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openCorrection(selectedDate, selectedRecord)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.06]"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
              )}
            </div>

            {selectedHoliday && (
              <div className="mb-4 rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs text-orange-200">
                <strong className="text-orange-100">{selectedHoliday.name}</strong> · {selectedHoliday.holiday_type} holiday
              </div>
            )}

            {!selectedRecord ? (
              <EmptyState
                icon={CalendarDays}
                title="No check-in recorded"
                description={isAdmin ? 'Click Edit to add or adjust attendance for this date.' : 'No attendance record exists for this date.'}
              />
            ) : (
              <div className="divide-y divide-white/[0.06] text-[13px]">
                <div className="flex justify-between py-2.5"><span className="text-zinc-400">Status</span><strong style={{ color: ATTENDANCE_STATUS[selectedRecord.status]?.color }}>{formatStatusLabel(selectedRecord.status)}</strong></div>
                <div className="flex justify-between py-2.5"><span className="text-zinc-400">Check-in</span><strong className="font-[var(--font-mono)] text-white tabular-nums">{formatTime(selectedRecord.check_in_at, timezone)}</strong></div>
                <div className="flex justify-between py-2.5"><span className="text-zinc-400">Check-out</span><strong className="font-[var(--font-mono)] text-white tabular-nums">{formatTime(selectedRecord.check_out_at, timezone)}</strong></div>
                <div className="flex justify-between py-2.5"><span className="text-zinc-400">Net Hours</span><strong className="font-[var(--font-mono)] text-white tabular-nums">{formatMinutes(selectedRecord.total_work_minutes)}</strong></div>
                <div className="flex justify-between py-2.5"><span className="text-zinc-400">Break</span><strong className="font-[var(--font-mono)] text-white tabular-nums">{selectedRecord.break_duration_minutes || 0} min</strong></div>
                <div className="flex justify-between py-2.5"><span className="text-zinc-400">Late By</span><strong className="font-[var(--font-mono)] text-white tabular-nums">{selectedRecord.late_minutes || 0} min</strong></div>
                <div className="flex justify-between py-2.5"><span className="text-zinc-400">Overtime</span><strong className="font-[var(--font-mono)] text-white tabular-nums">{formatMinutes(selectedRecord.overtime_minutes)}</strong></div>
                <div className="flex justify-between py-2.5"><span className="text-zinc-400">Early Departure</span><strong className="font-[var(--font-mono)] text-white tabular-nums">{selectedRecord.early_departure_minutes || 0} min</strong></div>
                {selectedRecord.notes && (
                  <div className="py-3">
                    <span className="text-xs text-zinc-500">Notes</span>
                    <p className="mt-1 whitespace-pre-wrap text-zinc-200">{selectedRecord.notes}</p>
                  </div>
                )}
                {selectedRecord.corrected_at && (
                  <p className="pt-3 text-xs text-zinc-500">
                    Corrected by admin on {formatDateTime(selectedRecord.corrected_at, timezone)}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'history' && (
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-white/[0.08] bg-[#08080A]/80 text-xs font-medium text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Check In</th>
                  <th className="px-4 py-3">Check Out</th>
                  <th className="px-4 py-3 text-right">Work Hours</th>
                  <th className="px-4 py-3 text-right">Overtime</th>
                  <th className="px-4 py-3 text-right">Late (min)</th>
                  <th className="px-4 py-3">Status</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {loading ? (
                  <>
                    <SkeletonRow cols={isAdmin ? 8 : 7} />
                    <SkeletonRow cols={isAdmin ? 8 : 7} />
                  </>
                ) : records.length === 0 ? (
                  <tr><td colSpan={isAdmin ? 8 : 7}><EmptyState icon={History} title="No attendance history" description="No attendance records found for this month." /></td></tr>
                ) : (
                  records.map((row) => (
                    <tr key={row.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-medium text-white tabular-nums whitespace-nowrap">{formatShortDate(row.work_date, timezone)}</td>
                      <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-zinc-300 tabular-nums whitespace-nowrap">{formatTime(row.check_in_at, timezone)}</td>
                      <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-zinc-300 tabular-nums whitespace-nowrap">{formatTime(row.check_out_at, timezone)}</td>
                      <td className="px-4 py-3 text-right font-[var(--font-mono)] text-xs text-zinc-200 tabular-nums">{formatMinutes(row.total_work_minutes)}</td>
                      <td className="px-4 py-3 text-right font-[var(--font-mono)] text-xs text-zinc-400 tabular-nums">{formatMinutes(row.overtime_minutes)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-zinc-300">{row.late_minutes || 0}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-xs font-semibold" style={{ color: ATTENDANCE_STATUS[row.status]?.color }}>
                          {formatStatusLabel(row.status)}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => openCorrection(row.work_date, row)} className="inline-flex h-8 items-center rounded-lg border border-white/10 bg-[#08080A] px-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.06]">
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'audit' && isAdmin && (
        <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] overflow-hidden">
          {auditLogs.length === 0 ? (
            <EmptyState icon={History} title="No audit events yet" description="Check-ins, check-outs, leave approvals, and admin corrections are logged automatically." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[13px]">
                <thead className="border-b border-white/[0.08] bg-[#08080A]/80 text-xs font-medium text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-[var(--font-mono)] text-xs text-zinc-400 whitespace-nowrap tabular-nums">{formatDateTime(log.created_at, timezone)}</td>
                      <td className="px-4 py-3 font-medium text-white">{log.actor?.full_name || log.actor?.email || 'System'}</td>
                      <td className="px-4 py-3 text-zinc-200 capitalize">{String(log.action || '').replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3 text-zinc-400">{log.entity_type}</td>
                      <td className="px-4 py-3 font-[var(--font-mono)] text-[11px] text-zinc-500 max-w-xs truncate">{JSON.stringify(log.details)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {correctionModal && (
        <Modal
          title={`Edit Attendance — ${correctionModal.workDate}`}
          description={`Times are entered in ${timezone} and logged permanently in the audit trail.`}
          onClose={() => setCorrectionModal(null)}
          footer={
            <>
              <button type="button" onClick={() => setCorrectionModal(null)} className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-4 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06]">
                Cancel
              </button>
              <button type="submit" form="corr-form" disabled={saving} className="h-9 rounded-lg bg-orange-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Correction'}
              </button>
            </>
          }
        >
          <form id="corr-form" className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleCorrectionSubmit}>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Check-in time</label>
              <input type="time" className={INPUT_CLS} value={correctionModal.checkInTime} onChange={(e) => setCorrectionModal({ ...correctionModal, checkInTime: e.target.value })} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Check-out time</label>
              <input type="time" className={INPUT_CLS} value={correctionModal.checkOutTime} onChange={(e) => setCorrectionModal({ ...correctionModal, checkOutTime: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Status</label>
              <select className={INPUT_CLS} value={correctionModal.status} onChange={(e) => setCorrectionModal({ ...correctionModal, status: e.target.value })}>
                {Object.entries(ATTENDANCE_STATUS).map(([key, item]) => (
                  <option key={key} value={key}>{item.label}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Admin note</label>
              <textarea
                rows={3}
                className="w-full rounded-lg border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                value={correctionModal.notes}
                onChange={(e) => setCorrectionModal({ ...correctionModal, notes: e.target.value })}
                placeholder="Explain why this record was adjusted..."
              />
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
