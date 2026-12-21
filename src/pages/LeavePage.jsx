import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Plus, XCircle } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { useAuth } from '../context/AuthContext';
import { fetchLeaveRequests, reviewLeaveRequest, submitLeaveRequest } from '../services/leaveService';
import { fetchHolidays } from '../services/settingsService';
import { formatLeaveTypeLabel, LEAVE_STATUS, LEAVE_TYPES } from '../utils/constants';
import { countWorkingDays, formatShortDate, toDateKey } from '../utils/date';

export default function LeavePage() {
  const { user, profile, companySettings, isAdmin, configured, schemaMissing, timezone } = useAuth();
  const todayKey = toDateKey(new Date(), timezone);
  const currentYear = Number(todayKey.slice(0, 4));

  const [requests, setRequests] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [applyOpen, setApplyOpen] = useState(false);
  const [applyForm, setApplyForm] = useState({
    leaveType: 'casual',
    startDate: todayKey,
    endDate: todayKey,
    reason: '',
  });
  const [reviewModal, setReviewModal] = useState(null);

  const loadData = useCallback(async () => {
    if (!configured || schemaMissing || !user?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [leaveList, holidayList] = await Promise.all([
        fetchLeaveRequests({ employeeId: isAdmin ? undefined : user.id, status: statusFilter }),
        fetchHolidays(currentYear),
      ]);
      setRequests(leaveList);
      setHolidays(holidayList);
    } catch (err) {
      setError(err?.message || 'Unable to load leave requests.');
    } finally {
      setLoading(false);
    }
  }, [configured, schemaMissing, user?.id, isAdmin, statusFilter, currentYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.holiday_date)), [holidays]);
  const workingDays = profile?.schedule?.weekly_working_days || [1, 2, 3, 4, 5, 6];
  const estimatedDays = useMemo(() => {
    if (!applyForm.startDate || !applyForm.endDate || applyForm.endDate < applyForm.startDate) return 0;
    return countWorkingDays(applyForm.startDate, applyForm.endDate, workingDays, holidaySet);
  }, [applyForm.startDate, applyForm.endDate, workingDays, holidaySet]);

  const leaveBalance = useMemo(() => {
    const used = { casual: 0, sick: 0, personal: 0, unpaid: 0 };
    for (const r of requests) {
      if (r.employee_id === user?.id && r.status === 'approved') {
        used[r.leave_type] = (used[r.leave_type] || 0) + Number(r.number_of_days || 0);
      }
    }
    return {
      casual: Math.max(0, (companySettings?.casual_leave_quota ?? 12) - used.casual),
      sick: Math.max(0, (companySettings?.sick_leave_quota ?? 12) - used.sick),
      personal: Math.max(0, (companySettings?.personal_leave_quota ?? 6) - used.personal),
      unpaidUsed: used.unpaid,
    };
  }, [requests, user?.id, companySettings]);

  const handleApply = async (event) => {
    event.preventDefault();
    if (applyForm.endDate < applyForm.startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    if (applyForm.reason.trim().length < 5) {
      setError('Please enter a brief reason (at least 5 characters).');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await submitLeaveRequest(applyForm);
      setApplyOpen(false);
      setApplyForm({ leaveType: 'casual', startDate: todayKey, endDate: todayKey, reason: '' });
      setSuccess('Leave application submitted successfully.');
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to submit leave request.');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!reviewModal) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await reviewLeaveRequest({
        leaveRequest: reviewModal.request,
        decision: reviewModal.decision,
        comment: reviewModal.comment,
      });
      setSuccess(`Leave request ${reviewModal.decision}. Email notification triggered.`);
      setReviewModal(null);
      await loadData();
    } catch (err) {
      setError(err?.message || 'Unable to process leave review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="page-header">
        <div>
          <h1 className="page-title">Leave Management</h1>
          <p className="page-subtitle">
            {isAdmin ? 'Review, approve, or reject employee leave requests' : 'Apply for leave and track approval status'}
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => setApplyOpen(true)} disabled={!configured || schemaMissing}>
            <Plus size={16} /> Apply for Leave
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {!isAdmin && (
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-label">Casual Leave Balance</span>
            <span className="stat-value">{leaveBalance.casual}</span>
            <span className="stat-note">of {companySettings?.casual_leave_quota ?? 12} days</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Sick Leave Balance</span>
            <span className="stat-value">{leaveBalance.sick}</span>
            <span className="stat-note">of {companySettings?.sick_leave_quota ?? 12} days</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Personal Leave Balance</span>
            <span className="stat-value">{leaveBalance.personal}</span>
            <span className="stat-note">of {companySettings?.personal_leave_quota ?? 6} days</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Unpaid Leave Used</span>
            <span className="stat-value">{leaveBalance.unpaidUsed}</span>
            <span className="stat-note">Approved days</span>
          </div>
        </div>
      )}

      <div className="tabs">
        {['all', 'pending', 'approved', 'rejected'].map((st) => (
          <button key={st} type="button" className={`tab-btn ${statusFilter === st ? 'active' : ''}`} onClick={() => setStatusFilter(st)} style={{ textTransform: 'capitalize' }}>
            {st}
          </button>
        ))}
      </div>

      <section className="card">
        {loading ? (
          <div><div className="skeleton-row" /><div className="skeleton-row" /><div className="skeleton-row" /></div>
        ) : requests.length === 0 ? (
          <EmptyState
            icon={CalendarDays}
            title="No leave requests"
            description="Submitted leave applications will appear here."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {isAdmin && <th>Employee</th>}
                  <th>Leave Type</th>
                  <th>Dates</th>
                  <th className="num">Days</th>
                  <th>Reason</th>
                  <th>Applied</th>
                  <th>Status</th>
                  {isAdmin && <th className="num">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {requests.map((req) => (
                  <tr key={req.id}>
                    {isAdmin && (
                      <td>
                        <div style={{ fontWeight: 600 }}>{req.profile?.full_name || 'Employee'}</div>
                        <div className="meta-inline">{req.profile?.department?.name || req.profile?.email}</div>
                      </td>
                    )}
                    <td style={{ fontWeight: 600 }}>{formatLeaveTypeLabel(req.leave_type)}</td>
                    <td className="tabular">
                      {formatShortDate(req.start_date, timezone)} – {formatShortDate(req.end_date, timezone)}
                    </td>
                    <td className="num tabular">{req.number_of_days}</td>
                    <td style={{ maxWidth: 260 }}>
                      <div>{req.reason}</div>
                      {req.admin_comment && (
                        <div className="meta-inline">Admin note: {req.admin_comment}</div>
                      )}
                    </td>
                    <td className="tabular">{formatShortDate(req.created_at, timezone)}</td>
                    <td>
                      <span className="status-text" style={{ color: LEAVE_STATUS[req.status]?.color }}>
                        {LEAVE_STATUS[req.status]?.label || req.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="num">
                        {req.status === 'pending' ? (
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => setReviewModal({ request: req, decision: 'approved', comment: '' })}
                            >
                              <CheckCircle2 size={13} /> Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setReviewModal({ request: req, decision: 'rejected', comment: '' })}
                            >
                              <XCircle size={13} /> Reject
                            </button>
                          </div>
                        ) : (
                          <span className="meta-inline">Reviewed</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {applyOpen && (
        <Modal
          title="Apply for Leave"
          onClose={() => setApplyOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setApplyOpen(false)}>Cancel</button>
              <button type="submit" form="leave-form" className="btn btn-primary" disabled={saving}>
                {saving ? 'Submitting...' : 'Submit Application'}
              </button>
            </>
          }
        >
          <form id="leave-form" className="form-grid" onSubmit={handleApply}>
            <div className="form-group full">
              <label htmlFor="lv-type">Leave type</label>
              <select id="lv-type" className="select" value={applyForm.leaveType} onChange={(e) => setApplyForm({ ...applyForm, leaveType: e.target.value })}>
                {LEAVE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="lv-start">Start date</label>
              <input id="lv-start" type="date" className="input" required value={applyForm.startDate} onChange={(e) => setApplyForm({ ...applyForm, startDate: e.target.value })} />
            </div>
            <div className="form-group">
              <label htmlFor="lv-end">End date</label>
              <input id="lv-end" type="date" className="input" required value={applyForm.endDate} onChange={(e) => setApplyForm({ ...applyForm, endDate: e.target.value })} />
            </div>
            <div className="form-group full">
              <span className="meta-inline">
                Calculated working days (excluding holidays & weekly offs): <strong className="tabular">{estimatedDays}</strong>
              </span>
            </div>
            <div className="form-group full">
              <label htmlFor="lv-reason">Reason</label>
              <textarea id="lv-reason" className="textarea" required value={applyForm.reason} onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })} placeholder="State the reason for your leave request..." />
            </div>
          </form>
        </Modal>
      )}

      {reviewModal && (
        <Modal
          title={`${reviewModal.decision === 'approved' ? 'Approve' : 'Reject'} Leave Request`}
          onClose={() => setReviewModal(null)}
          footer={
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setReviewModal(null)}>Cancel</button>
              <button
                type="submit"
                form="review-form"
                className={`btn ${reviewModal.decision === 'approved' ? 'btn-success' : 'btn-danger'}`}
                disabled={saving}
              >
                {saving ? 'Updating...' : `Confirm ${reviewModal.decision === 'approved' ? 'Approval' : 'Rejection'}`}
              </button>
            </>
          }
        >
          <p style={{ fontSize: 13, marginTop: 0 }}>
            <strong>{reviewModal.request.profile?.full_name}</strong> · {formatLeaveTypeLabel(reviewModal.request.leave_type)} ·{' '}
            {formatShortDate(reviewModal.request.start_date, timezone)} to {formatShortDate(reviewModal.request.end_date, timezone)} ({reviewModal.request.number_of_days} day(s))
          </p>
          <form id="review-form" onSubmit={handleReviewSubmit}>
            <div className="form-group">
              <label htmlFor="rev-comment">Admin comment (optional)</label>
              <textarea
                id="rev-comment"
                className="textarea"
                value={reviewModal.comment}
                onChange={(e) => setReviewModal({ ...reviewModal, comment: e.target.value })}
                placeholder="Add a note for the employee..."
              />
            </div>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
