import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import { SkeletonRow } from '../../components/common/Skeleton';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchDepartments } from '../../services/employeeService';
import {
  deleteHoliday,
  deleteWorkSchedule,
  fetchHolidays,
  fetchWorkSchedules,
  saveHoliday,
  saveWorkSchedule,
} from '../../services/settingsService';
import { WEEKDAYS } from '../../utils/constants';
import {
  formatMinutes,
  formatShortDate,
  formatTimeOfDay,
  getScheduledWorkMinutes,
  toDateKey,
} from '../../utils/date';

const EMPTY_SCHEDULE = {
  name: '',
  start_time: '09:30',
  end_time: '18:30',
  is_overnight: false,
  break_duration_minutes: 60,
  weekly_working_days: [1, 2, 3, 4, 5, 6],
  grace_period_minutes: 10,
  late_threshold_minutes: 15,
  half_day_threshold_minutes: 240,
  department_id: '',
  is_default: false,
};

const HOLIDAY_TYPE_BADGES = {
  public: 'bg-orange-500/15 text-orange-300 ring-orange-500/30',
  company: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  optional: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
};

const inputCls =
  'w-full rounded-lg border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none transition-colors focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 disabled:bg-white/[0.04] disabled:text-zinc-500';
const labelCls = 'mb-1.5 block text-xs font-semibold text-zinc-300';

export default function SchedulesPage() {
  const { configured, schemaMissing, timezone } = useAuth();
  const { toast } = useToast();
  const currentYear = Number(toDateKey(new Date(), timezone).slice(0, 4));
  const [tab, setTab] = useState('schedules');
  const [holidayYear, setHolidayYear] = useState(currentYear);

  const [schedules, setSchedules] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [schedModal, setSchedModal] = useState(null);
  const [holidayModal, setHolidayModal] = useState(null);

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [schedList, holList, deptList] = await Promise.all([
        fetchWorkSchedules(),
        fetchHolidays(holidayYear),
        fetchDepartments(),
      ]);
      setSchedules(schedList);
      setHolidays(holList);
      setDepartments(deptList);
    } catch (err) {
      setError(err?.message || 'Unable to load schedules and holidays.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing, holidayYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleWorkingDay = (isoDay) => {
    if (!schedModal) return;
    const exists = schedModal.weekly_working_days.includes(isoDay);
    const next = exists
      ? schedModal.weekly_working_days.filter((d) => d !== isoDay)
      : [...schedModal.weekly_working_days, isoDay].sort((a, b) => a - b);
    setSchedModal({ ...schedModal, weekly_working_days: next });
  };

  const handleSaveSchedule = async (event) => {
    event.preventDefault();
    if (!schedModal.weekly_working_days.length) {
      const msg = 'Select at least one weekly working day.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await saveWorkSchedule(schedModal);
      setSchedModal(null);
      toast.success('Work schedule saved.');
      await loadData();
    } catch (err) {
      const msg = err?.message || 'Unable to save schedule.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSchedule = async (sched) => {
    try {
      await deleteWorkSchedule(sched.id);
      toast.success(`Deleted "${sched.name}".`);
      await loadData();
    } catch (err) {
      const msg = err?.message || 'Unable to delete schedule.';
      setError(msg);
      toast.error(msg);
    }
  };

  const handleSaveHoliday = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await saveHoliday(holidayModal);
      setHolidayModal(null);
      toast.success('Holiday saved.');
      await loadData();
    } catch (err) {
      const msg = err?.message || 'Unable to save holiday.';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteHoliday = async (hol) => {
    try {
      await deleteHoliday(hol.id);
      toast.success(`Removed "${hol.name}".`);
      await loadData();
    } catch (err) {
      const msg = err?.message || 'Unable to delete holiday.';
      setError(msg);
      toast.error(msg);
    }
  };

  return (
    <AppShell>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Work Schedules &amp; Holidays</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Configure shift timings, unpaid breaks, grace periods, late thresholds, and company holidays.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {tab === 'schedules' ? (
            <button
              type="button"
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => setSchedModal({ ...EMPTY_SCHEDULE })}
              disabled={!configured || schemaMissing}
            >
              <Plus className="h-4 w-4" /> New Schedule
            </button>
          ) : (
            <button
              type="button"
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 shadow-sm transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() =>
                setHolidayModal({
                  name: '',
                  holiday_date: `${holidayYear}-01-01`,
                  holiday_type: 'public',
                  description: '',
                })
              }
              disabled={!configured || schemaMissing}
            >
              <Plus className="h-4 w-4" /> Add Holiday
            </button>
          )}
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

      <div className="mb-5 inline-flex rounded-xl border border-white/[0.08] bg-[#08080A] p-1">
        <button
          type="button"
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-medium transition-all ${
            tab === 'schedules'
              ? 'bg-[#18181D] text-white ring-1 ring-white/10'
              : 'text-zinc-400 hover:text-white'
          }`}
          onClick={() => setTab('schedules')}
        >
          <CalendarClock className="h-4 w-4" />
          Work Schedules
          <span className="tabular-nums text-xs text-zinc-500">{schedules.length}</span>
        </button>
        <button
          type="button"
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-1.5 text-sm font-medium transition-all ${
            tab === 'holidays'
              ? 'bg-[#18181D] text-white ring-1 ring-white/10'
              : 'text-zinc-400 hover:text-white'
          }`}
          onClick={() => setTab('holidays')}
        >
          <CalendarDays className="h-4 w-4" />
          Holidays
          <span className="tabular-nums text-xs text-zinc-500">{holidays.length}</span>
        </button>
      </div>

      {tab === 'schedules' ? (
        <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E0E10]">
          {loading ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-white/[0.06]">
                  <SkeletonRow cols={7} />
                  <SkeletonRow cols={7} />
                  <SkeletonRow cols={7} />
                </tbody>
              </table>
            </div>
          ) : schedules.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No work schedules"
              description="Create a schedule to define working hours, breaks, and attendance rules."
              action={
                <button
                  type="button"
                  onClick={() => setSchedModal({ ...EMPTY_SCHEDULE })}
                  disabled={!configured || schemaMissing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Create schedule
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#08080A]/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="whitespace-nowrap px-5 py-3">Schedule Name</th>
                    <th className="whitespace-nowrap px-4 py-3">Shift Time</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Break</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Net Hours</th>
                    <th className="whitespace-nowrap px-4 py-3">Working Days</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right">Grace / Late</th>
                    <th className="whitespace-nowrap px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {schedules.map((sched) => (
                    <tr key={sched.id} className="transition-colors hover:bg-white/[0.03]">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-white">{sched.name}</div>
                        <div className="mt-0.5 text-xs text-zinc-400">
                          {sched.is_default ? 'Company Default' : sched.department?.name || 'Custom'}
                          {sched.is_overnight ? ' · Overnight' : ''}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[13px] text-zinc-300 tabular-nums">
                        {formatTimeOfDay(sched.start_time)} – {formatTimeOfDay(sched.end_time)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-zinc-400 tabular-nums">
                        {sched.break_duration_minutes}m
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-[13px] font-medium text-white tabular-nums">
                        {formatMinutes(getScheduledWorkMinutes(sched))}
                      </td>
                      <td className="px-4 py-3.5 text-zinc-300">
                        <div className="flex flex-wrap gap-1">
                          {WEEKDAYS.map((d) => {
                            const isOn = (sched.weekly_working_days || []).includes(d.iso);
                            return (
                              <span
                                key={d.iso}
                                className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                  isOn
                                    ? 'bg-orange-500/15 text-orange-300'
                                    : 'bg-white/[0.03] text-zinc-600'
                                }`}
                              >
                                {d.short.slice(0, 2)}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-zinc-400 tabular-nums">
                        {sched.grace_period_minutes}m / {sched.late_threshold_minutes}m
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                            onClick={() =>
                              setSchedModal({ ...sched, department_id: sched.department_id || '' })
                            }
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          {!sched.is_default && (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 py-1.5 text-xs font-medium text-red-400 transition-colors hover:border-red-500/30 hover:bg-red-500/10"
                              onClick={() => handleDeleteSchedule(sched)}
                              aria-label={`Delete ${sched.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          )}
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
        <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0E0E10]">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] px-5 py-4">
            <div className="w-36">
              <label htmlFor="hol-year" className={labelCls}>
                Calendar Year
              </label>
              <input
                id="hol-year"
                type="number"
                className={`${inputCls} tabular-nums`}
                value={holidayYear}
                onChange={(e) => setHolidayYear(Number(e.target.value) || currentYear)}
              />
            </div>
            <p className="text-xs text-zinc-400">
              Holidays are automatically excluded from attendance percentage calculations.
            </p>
          </div>

          {loading ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-white/[0.06]">
                  <SkeletonRow cols={5} />
                  <SkeletonRow cols={5} />
                </tbody>
              </table>
            </div>
          ) : holidays.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={`No holidays listed for ${holidayYear}`}
              description="Add public or company holidays so attendance percentages exclude non-working days."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#08080A]/80 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    <th className="whitespace-nowrap px-5 py-3">Holiday</th>
                    <th className="whitespace-nowrap px-4 py-3">Date</th>
                    <th className="whitespace-nowrap px-4 py-3">Type</th>
                    <th className="whitespace-nowrap px-4 py-3">Description</th>
                    <th className="whitespace-nowrap px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {holidays.map((hol) => (
                    <tr key={hol.id} className="transition-colors hover:bg-white/[0.03]">
                      <td className="px-5 py-3.5 font-semibold text-white">{hol.name}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-zinc-300 tabular-nums">
                        {formatShortDate(hol.holiday_date, timezone)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${
                            HOLIDAY_TYPE_BADGES[hol.holiday_type] ||
                            'bg-white/[0.06] text-zinc-300 ring-white/10'
                          }`}
                        >
                          {hol.holiday_type}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-zinc-400">{hol.description || '—'}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/[0.06] hover:text-white"
                            onClick={() => setHolidayModal({ ...hol })}
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 py-1.5 text-xs font-medium text-red-400 transition-colors hover:border-red-500/30 hover:bg-red-500/10"
                            onClick={() => handleDeleteHoliday(hol)}
                            aria-label={`Delete ${hol.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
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
      )}

      {schedModal && (
        <Modal
          title={schedModal.id ? 'Edit Work Schedule' : 'Create Work Schedule'}
          description="Define shift hours, breaks, and grace thresholds."
          onClose={() => setSchedModal(null)}
          footer={
            <>
              <button
                type="button"
                className="rounded-lg border border-white/10 bg-[#08080A] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.06]"
                onClick={() => setSchedModal(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="sched-form"
                className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-orange-400 disabled:opacity-50"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Schedule'}
              </button>
            </>
          }
        >
          <form id="sched-form" className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleSaveSchedule}>
            <div className="sm:col-span-2">
              <label htmlFor="sched-name" className={labelCls}>Schedule name</label>
              <input
                id="sched-name"
                className={inputCls}
                placeholder="e.g. General Shift"
                required
                value={schedModal.name}
                onChange={(e) => setSchedModal({ ...schedModal, name: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="sched-start" className={labelCls}>Start time</label>
              <input
                id="sched-start"
                type="time"
                className={`${inputCls} tabular-nums`}
                required
                value={schedModal.start_time.slice(0, 5)}
                onChange={(e) => setSchedModal({ ...schedModal, start_time: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="sched-end" className={labelCls}>End time</label>
              <input
                id="sched-end"
                type="time"
                className={`${inputCls} tabular-nums`}
                required
                value={schedModal.end_time.slice(0, 5)}
                onChange={(e) => setSchedModal({ ...schedModal, end_time: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="sched-break" className={labelCls}>Unpaid break (minutes)</label>
              <input
                id="sched-break"
                type="number"
                min="0"
                max="240"
                className={`${inputCls} tabular-nums`}
                value={schedModal.break_duration_minutes}
                onChange={(e) =>
                  setSchedModal({ ...schedModal, break_duration_minutes: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="sched-grace" className={labelCls}>Grace period (minutes)</label>
              <input
                id="sched-grace"
                type="number"
                min="0"
                max="120"
                className={`${inputCls} tabular-nums`}
                value={schedModal.grace_period_minutes}
                onChange={(e) =>
                  setSchedModal({ ...schedModal, grace_period_minutes: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="sched-late" className={labelCls}>Late threshold (minutes)</label>
              <input
                id="sched-late"
                type="number"
                min="0"
                max="240"
                className={`${inputCls} tabular-nums`}
                value={schedModal.late_threshold_minutes}
                onChange={(e) =>
                  setSchedModal({ ...schedModal, late_threshold_minutes: e.target.value })
                }
              />
            </div>
            <div>
              <label htmlFor="sched-half" className={labelCls}>Half-day threshold (minutes)</label>
              <input
                id="sched-half"
                type="number"
                min="60"
                max="720"
                className={`${inputCls} tabular-nums`}
                value={schedModal.half_day_threshold_minutes}
                onChange={(e) =>
                  setSchedModal({ ...schedModal, half_day_threshold_minutes: e.target.value })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="sched-dept" className={labelCls}>Assign to department (optional)</label>
              <select
                id="sched-dept"
                className={inputCls}
                value={schedModal.department_id || ''}
                onChange={(e) => setSchedModal({ ...schedModal, department_id: e.target.value })}
              >
                <option value="">None (company or employee level)</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <span className={labelCls}>Weekly working days</span>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((day) => {
                  const active = schedModal.weekly_working_days.includes(day.iso);
                  return (
                    <button
                      key={day.iso}
                      type="button"
                      onClick={() => toggleWorkingDay(day.iso)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-orange-500 bg-orange-500 text-zinc-950 shadow-sm'
                          : 'border-white/10 bg-[#08080A] text-zinc-300 hover:border-white/20 hover:bg-white/[0.06]'
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/10 bg-[#08080A] px-3 py-2.5 text-sm text-zinc-200">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-white/20 accent-orange-500"
                checked={schedModal.is_overnight}
                onChange={(e) => setSchedModal({ ...schedModal, is_overnight: e.target.checked })}
              />
              Overnight shift
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/10 bg-[#08080A] px-3 py-2.5 text-sm text-zinc-200">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-white/20 accent-orange-500"
                checked={schedModal.is_default}
                onChange={(e) => setSchedModal({ ...schedModal, is_default: e.target.checked })}
              />
              Default company schedule
            </label>
          </form>
        </Modal>
      )}

      {holidayModal && (
        <Modal
          title={holidayModal.id ? 'Edit Holiday' : 'Add Holiday'}
          description="Public and company holidays are excluded from working day totals."
          onClose={() => setHolidayModal(null)}
          maxWidth="max-w-lg"
          footer={
            <>
              <button
                type="button"
                className="rounded-lg border border-white/10 bg-[#08080A] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-white/[0.06]"
                onClick={() => setHolidayModal(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="hol-form"
                className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-zinc-950 transition-colors hover:bg-orange-400 disabled:opacity-50"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Holiday'}
              </button>
            </>
          }
        >
          <form id="hol-form" className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleSaveHoliday}>
            <div className="sm:col-span-2">
              <label htmlFor="hol-name" className={labelCls}>Holiday name</label>
              <input
                id="hol-name"
                className={inputCls}
                placeholder="e.g. Independence Day"
                required
                value={holidayModal.name}
                onChange={(e) => setHolidayModal({ ...holidayModal, name: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="hol-date" className={labelCls}>Date</label>
              <input
                id="hol-date"
                type="date"
                className={`${inputCls} tabular-nums`}
                required
                value={holidayModal.holiday_date}
                onChange={(e) => setHolidayModal({ ...holidayModal, holiday_date: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="hol-type" className={labelCls}>Type</label>
              <select
                id="hol-type"
                className={inputCls}
                value={holidayModal.holiday_type}
                onChange={(e) => setHolidayModal({ ...holidayModal, holiday_type: e.target.value })}
              >
                <option value="public">Public</option>
                <option value="company">Company</option>
                <option value="optional">Optional</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="hol-desc" className={labelCls}>Description</label>
              <textarea
                id="hol-desc"
                rows={3}
                className={inputCls}
                placeholder="Optional notes for employees"
                value={holidayModal.description || ''}
                onChange={(e) => setHolidayModal({ ...holidayModal, description: e.target.value })}
              />
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
