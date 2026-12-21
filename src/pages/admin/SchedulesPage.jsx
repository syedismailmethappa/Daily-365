import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CalendarDays, Plus } from 'lucide-react';
import AppShell from '../../components/layout/AppShell';
import EmptyState from '../../components/common/EmptyState';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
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
import { formatMinutes, formatShortDate, formatTimeOfDay, getScheduledWorkMinutes, toDateKey } from '../../utils/date';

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

export default function SchedulesPage() {
  const { configured, schemaMissing, timezone } = useAuth();
  const currentYear = Number(toDateKey(new Date(), timezone).slice(0, 4));
  const [tab, setTab] = useState('schedules');
  const [holidayYear, setHolidayYear] = useState(currentYear);

  const [schedules, setSchedules] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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
      setError('Select at least one weekly working day.');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await saveWorkSchedule(schedModal);
      setSchedModal(null);
      setSuccess('Work schedule saved.');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to save schedule.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveHoliday = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await saveHoliday(holidayModal);
      setHolidayModal(null);
      setSuccess('Holiday saved.');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to save holiday.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Work Schedules & Holidays</h1>
          <p className="page-subtitle">Configure shift timings, breaks, grace periods, late thresholds, and company holidays</p>
        </div>
        <div className="page-actions">
          {tab === 'schedules' ? (
            <button type="button" className="btn btn-primary" onClick={() => setSchedModal({ ...EMPTY_SCHEDULE })} disabled={!configured || schemaMissing}>
              <Plus size={16} /> New Schedule
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={() => setHolidayModal({ name: '', holiday_date: `${holidayYear}-01-01`, holiday_type: 'public', description: '' })} disabled={!configured || schemaMissing}>
              <Plus size={16} /> Add Holiday
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'schedules' ? 'active' : ''}`} onClick={() => setTab('schedules')}>
          Work Schedules ({schedules.length})
        </button>
        <button type="button" className={`tab-btn ${tab === 'holidays' ? 'active' : ''}`} onClick={() => setTab('holidays')}>
          Holidays ({holidays.length})
        </button>
      </div>

      {tab === 'schedules' ? (
        <section className="card">
          {loading ? (
            <div><div className="skeleton-row" /><div className="skeleton-row" /></div>
          ) : schedules.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No work schedules" description="Create a schedule to define working hours and attendance rules." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Schedule Name</th>
                    <th>Shift Time</th>
                    <th className="num">Break</th>
                    <th className="num">Net Hours</th>
                    <th>Working Days</th>
                    <th className="num">Grace / Late</th>
                    <th className="num">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((sched) => (
                    <tr key={sched.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{sched.name}</div>
                        <div className="meta-inline">
                          {sched.is_default ? 'Company Default' : (sched.department?.name || 'Custom')}
                          {sched.is_overnight ? ' · Overnight' : ''}
                        </div>
                      </td>
                      <td className="mono">{formatTimeOfDay(sched.start_time)} – {formatTimeOfDay(sched.end_time)}</td>
                      <td className="num tabular">{sched.break_duration_minutes}m</td>
                      <td className="num mono">{formatMinutes(getScheduledWorkMinutes(sched))}</td>
                      <td>
                        {WEEKDAYS.filter((d) => (sched.weekly_working_days || []).includes(d.iso)).map((d) => d.short).join(', ')}
                      </td>
                      <td className="num tabular">{sched.grace_period_minutes}m / {sched.late_threshold_minutes}m</td>
                      <td className="num">
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSchedModal({ ...sched, department_id: sched.department_id || '' })}>
                            Edit
                          </button>
                          {!sched.is_default && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={async () => {
                                try {
                                  await deleteWorkSchedule(sched.id);
                                  await loadData();
                                } catch (err) {
                                  setError(err?.message || 'Unable to delete schedule.');
                                }
                              }}
                            >
                              Delete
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
        <section className="card">
          <div className="filter-bar">
            <div className="form-group" style={{ width: 130 }}>
              <label htmlFor="hol-year">Year</label>
              <input id="hol-year" type="number" className="input tabular" value={holidayYear} onChange={(e) => setHolidayYear(Number(e.target.value) || currentYear)} />
            </div>
          </div>
          {holidays.length === 0 ? (
            <EmptyState icon={CalendarDays} title={`No holidays listed for ${holidayYear}`} description="Add public or company holidays so attendance percentages exclude non-working days." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Holiday</th>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th className="num">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {holidays.map((hol) => (
                    <tr key={hol.id}>
                      <td style={{ fontWeight: 600 }}>{hol.name}</td>
                      <td className="tabular">{formatShortDate(hol.holiday_date, timezone)}</td>
                      <td style={{ textTransform: 'capitalize' }}>{hol.holiday_type}</td>
                      <td>{hol.description || '—'}</td>
                      <td className="num">
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setHolidayModal({ ...hol })}>Edit</button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={async () => {
                              try {
                                await deleteHoliday(hol.id);
                                await loadData();
                              } catch (err) {
                                setError(err?.message || 'Unable to delete holiday.');
                              }
                            }}
                          >
                            Delete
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
          onClose={() => setSchedModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setSchedModal(null)}>Cancel</button>
              <button type="submit" form="sched-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Schedule'}
              </button>
            </>
          }
        >
          <form id="sched-form" className="form-grid" onSubmit={handleSaveSchedule}>
            <div className="form-group full">
              <label>Schedule name</label>
              <input className="input" required value={schedModal.name} onChange={(e) => setSchedModal({ ...schedModal, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Start time</label>
              <input type="time" className="input" required value={schedModal.start_time.slice(0, 5)} onChange={(e) => setSchedModal({ ...schedModal, start_time: e.target.value })} />
            </div>
            <div className="form-group">
              <label>End time</label>
              <input type="time" className="input" required value={schedModal.end_time.slice(0, 5)} onChange={(e) => setSchedModal({ ...schedModal, end_time: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Unpaid break (minutes)</label>
              <input type="number" min="0" max="240" className="input" value={schedModal.break_duration_minutes} onChange={(e) => setSchedModal({ ...schedModal, break_duration_minutes: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Grace period (minutes)</label>
              <input type="number" min="0" max="120" className="input" value={schedModal.grace_period_minutes} onChange={(e) => setSchedModal({ ...schedModal, grace_period_minutes: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Late threshold (minutes)</label>
              <input type="number" min="0" max="240" className="input" value={schedModal.late_threshold_minutes} onChange={(e) => setSchedModal({ ...schedModal, late_threshold_minutes: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Half-day threshold (minutes)</label>
              <input type="number" min="60" max="720" className="input" value={schedModal.half_day_threshold_minutes} onChange={(e) => setSchedModal({ ...schedModal, half_day_threshold_minutes: e.target.value })} />
            </div>
            <div className="form-group full">
              <label>Assign to department (optional)</label>
              <select className="select" value={schedModal.department_id || ''} onChange={(e) => setSchedModal({ ...schedModal, department_id: e.target.value })}>
                <option value="">None (company or employee level)</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div className="form-group full">
              <label>Weekly working days</label>
              <div className="weekday-picker">
                {WEEKDAYS.map((day) => {
                  const active = schedModal.weekly_working_days.includes(day.iso);
                  return (
                    <button key={day.iso} type="button" className={`weekday-chip ${active ? 'active' : ''}`} onClick={() => toggleWorkingDay(day.iso)}>
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="form-group">
              <label className="checkbox-row">
                <input type="checkbox" checked={schedModal.is_overnight} onChange={(e) => setSchedModal({ ...schedModal, is_overnight: e.target.checked })} />
                Overnight shift (crosses midnight)
              </label>
            </div>
            <div className="form-group">
              <label className="checkbox-row">
                <input type="checkbox" checked={schedModal.is_default} onChange={(e) => setSchedModal({ ...schedModal, is_default: e.target.checked })} />
                Default company schedule
              </label>
            </div>
          </form>
        </Modal>
      )}

      {holidayModal && (
        <Modal
          title={holidayModal.id ? 'Edit Holiday' : 'Add Holiday'}
          onClose={() => setHolidayModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setHolidayModal(null)}>Cancel</button>
              <button type="submit" form="hol-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Holiday'}
              </button>
            </>
          }
        >
          <form id="hol-form" className="form-grid" onSubmit={handleSaveHoliday}>
            <div className="form-group full">
              <label>Holiday name</label>
              <input className="input" required value={holidayModal.name} onChange={(e) => setHolidayModal({ ...holidayModal, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Date</label>
              <input type="date" className="input" required value={holidayModal.holiday_date} onChange={(e) => setHolidayModal({ ...holidayModal, holiday_date: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Type</label>
              <select className="select" value={holidayModal.holiday_type} onChange={(e) => setHolidayModal({ ...holidayModal, holiday_type: e.target.value })}>
                <option value="public">Public</option>
                <option value="company">Company</option>
                <option value="optional">Optional</option>
              </select>
            </div>
            <div className="form-group full">
              <label>Description</label>
              <textarea className="textarea" value={holidayModal.description || ''} onChange={(e) => setHolidayModal({ ...holidayModal, description: e.target.value })} />
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
