import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Edit3, History, LogIn, LogOut } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import AttendanceCalendar from '../components/common/AttendanceCalendar';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { useAuth } from '../context/AuthContext';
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

export default function AttendancePage() {
  const { user, profile, isAdmin, configured, schemaMissing, timezone } = useAuth();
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
  const [success, setSuccess] = useState('');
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

  const selectedEmployeeObj = isAdmin
    ? employees.find((e) => e.id === targetEmployeeId) || profile
    : profile;
  const workingDays = selectedEmployeeObj?.schedule?.weekly_working_days || [1, 2, 3, 4, 5, 6];

  const handlePrevMonth = () => {
    if (monthIndex === 0) {
      setYear((y) => y - 1);
      setMonthIndex(11);
    } else {
      setMonthIndex((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (monthIndex === 11) {
      setYear((y) => y + 1);
      setMonthIndex(0);
    } else {
      setMonthIndex((m) => m + 1);
    }
  };

  const handleQuickAction = async () => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (openShift) {
        const res = await checkOutEmployee();
        setSuccess(`Checked out at ${formatTime(res.check_out_at, timezone)} (${formatMinutes(res.total_work_minutes)} worked).`);
      } else {
        const res = await checkInEmployee();
        setSuccess(`Checked in at ${formatTime(res.check_in_at, timezone)}.`);
      }
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to record attendance.');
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
    setError('');
    setSuccess('');
    try {
      const checkInAt = correctionModal.checkInTime
        ? localDateTimeToUtcIso(correctionModal.workDate, correctionModal.checkInTime, timezone)
        : null;
      const checkOutAt = correctionModal.checkOutTime
        ? localDateTimeToUtcIso(correctionModal.workDate, correctionModal.checkOutTime, timezone)
        : null;
      await adminUpsertAttendance({
        employeeId: correctionModal.employeeId,
        workDate: correctionModal.workDate,
        checkInAt,
        checkOutAt,
        status: correctionModal.status,
        notes: correctionModal.notes,
      });
      setCorrectionModal(null);
      setSuccess(`Attendance for ${correctionModal.workDate} updated and logged in audit trail.`);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to save attendance correction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Attendance</h1>
          <p className="page-subtitle">Monthly calendar, daily timestamps (stored UTC · displayed {timezone})</p>
        </div>
        <div className="page-actions">
          {isAdmin && (
            <select
              className="select"
              style={{ width: 220 }}
              value={targetEmployeeId || ''}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              aria-label="Inspect employee attendance"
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
            className={`btn ${openShift ? 'btn-danger' : 'btn-primary'}`}
            onClick={handleQuickAction}
            disabled={saving || !configured || schemaMissing}
          >
            {openShift ? <><LogOut size={15} /> Check Out</> : <><LogIn size={15} /> Check In</>}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="tabs">
        <button type="button" className={`tab-btn ${tab === 'calendar' ? 'active' : ''}`} onClick={() => setTab('calendar')}>
          Calendar View
        </button>
        <button type="button" className={`tab-btn ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
          History Table ({records.length})
        </button>
        {isAdmin && (
          <button type="button" className={`tab-btn ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}>
            Audit Log
          </button>
        )}
      </div>

      {tab === 'calendar' && (
        <div className="grid-main-side">
          <section className="card">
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

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">{formatShortDate(selectedDate, timezone)}</h2>
                <p className="card-subtitle">{selectedEmployeeObj?.full_name || 'Employee'}</p>
              </div>
              {isAdmin && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => openCorrection(selectedDate, selectedRecord)}>
                  <Edit3 size={13} /> Edit
                </button>
              )}
            </div>

            {selectedHoliday && (
              <div className="alert alert-info">
                <CalendarDays size={16} />
                <div><strong>{selectedHoliday.name}</strong> ({selectedHoliday.holiday_type} holiday)</div>
              </div>
            )}

            {!selectedRecord ? (
              <EmptyState
                icon={CalendarDays}
                title="No check-in recorded"
                description={isAdmin ? 'Use Edit to record or correct attendance for this date.' : 'No attendance record exists for the selected date.'}
              />
            ) : (
              <div style={{ display: 'grid', gap: 12, fontSize: 13 }}>
                <div className="list-item">
                  <span className="meta-inline">Status</span>
                  <strong style={{ color: ATTENDANCE_STATUS[selectedRecord.status]?.color }}>
                    {formatStatusLabel(selectedRecord.status)}
                  </strong>
                </div>
                <div className="list-item">
                  <span className="meta-inline">Check-in</span>
                  <strong className="mono">{formatTime(selectedRecord.check_in_at, timezone)}</strong>
                </div>
                <div className="list-item">
                  <span className="meta-inline">Check-out</span>
                  <strong className="mono">{formatTime(selectedRecord.check_out_at, timezone)}</strong>
                </div>
                <div className="list-item">
                  <span className="meta-inline">Net Working Hours</span>
                  <strong className="mono">{formatMinutes(selectedRecord.total_work_minutes)}</strong>
                </div>
                <div className="list-item">
                  <span className="meta-inline">Break Deduction</span>
                  <strong className="mono">{selectedRecord.break_duration_minutes || 0} min</strong>
                </div>
                <div className="list-item">
                  <span className="meta-inline">Late By</span>
                  <strong className="mono">{selectedRecord.late_minutes || 0} min</strong>
                </div>
                <div className="list-item">
                  <span className="meta-inline">Overtime</span>
                  <strong className="mono">{formatMinutes(selectedRecord.overtime_minutes)}</strong>
                </div>
                <div className="list-item">
                  <span className="meta-inline">Early Departure</span>
                  <strong className="mono">{selectedRecord.early_departure_minutes || 0} min</strong>
                </div>
                {selectedRecord.notes && (
                  <div style={{ paddingTop: 6 }}>
                    <span className="meta-inline">Notes</span>
                    <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{selectedRecord.notes}</p>
                  </div>
                )}
                {selectedRecord.corrected_at && (
                  <p className="meta-inline" style={{ margin: 0 }}>
                    Corrected by admin on {formatDateTime(selectedRecord.corrected_at, timezone)}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'history' && (
        <section className="card">
          {loading ? (
            <div><div className="skeleton-row" /><div className="skeleton-row" /></div>
          ) : records.length === 0 ? (
            <EmptyState icon={History} title="No attendance history" description="No attendance records exist for the selected month." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Check In</th>
                    <th>Check Out</th>
                    <th className="num">Work Hours</th>
                    <th className="num">Overtime</th>
                    <th className="num">Late (min)</th>
                    <th>Status</th>
                    {isAdmin && <th className="num">Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {records.map((row) => (
                    <tr key={row.id}>
                      <td className="tabular">{formatShortDate(row.work_date, timezone)}</td>
                      <td className="mono">{formatTime(row.check_in_at, timezone)}</td>
                      <td className="mono">{formatTime(row.check_out_at, timezone)}</td>
                      <td className="num mono">{formatMinutes(row.total_work_minutes)}</td>
                      <td className="num mono">{formatMinutes(row.overtime_minutes)}</td>
                      <td className="num tabular">{row.late_minutes || 0}</td>
                      <td>
                        <span className="status-text" style={{ color: ATTENDANCE_STATUS[row.status]?.color }}>
                          {formatStatusLabel(row.status)}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="num">
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openCorrection(row.work_date, row)}>
                            Edit
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'audit' && isAdmin && (
        <section className="card">
          {auditLogs.length === 0 ? (
            <EmptyState icon={History} title="No audit events yet" description="Check-ins, check-outs, leave decisions, and admin corrections are logged automatically." />
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>{formatDateTime(log.created_at, timezone)}</td>
                      <td>{log.actor?.full_name || log.actor?.email || 'System'}</td>
                      <td style={{ fontWeight: 600 }}>{log.action}</td>
                      <td>{log.entity_type}</td>
                      <td className="mono" style={{ fontSize: 11, maxWidth: 320, overflowWrap: 'anywhere' }}>
                        {JSON.stringify(log.details)}
                      </td>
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
          onClose={() => setCorrectionModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setCorrectionModal(null)}>Cancel</button>
              <button type="submit" form="corr-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Audited Correction'}
              </button>
            </>
          }
        >
          <p className="meta-inline" style={{ marginTop: 0, marginBottom: 14 }}>
            All admin corrections recalculate working hours and are recorded permanently in the audit log. Times are entered in <strong>{timezone}</strong>.
          </p>
          <form id="corr-form" className="form-grid" onSubmit={handleCorrectionSubmit}>
            <div className="form-group">
              <label>Check-in time</label>
              <input type="time" className="input" value={correctionModal.checkInTime} onChange={(e) => setCorrectionModal({ ...correctionModal, checkInTime: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Check-out time</label>
              <input type="time" className="input" value={correctionModal.checkOutTime} onChange={(e) => setCorrectionModal({ ...correctionModal, checkOutTime: e.target.value })} />
            </div>
            <div className="form-group full">
              <label>Status</label>
              <select className="select" value={correctionModal.status} onChange={(e) => setCorrectionModal({ ...correctionModal, status: e.target.value })}>
                {Object.entries(ATTENDANCE_STATUS).map(([key, item]) => (
                  <option key={key} value={key}>{item.label}</option>
                ))}
              </select>
            </div>
            <div className="form-group full">
              <label>Reason / Admin note</label>
              <textarea className="textarea" value={correctionModal.notes} onChange={(e) => setCorrectionModal({ ...correctionModal, notes: e.target.value })} placeholder="Explain why this record was adjusted..." />
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
