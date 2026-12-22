import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Check, Plus, X } from 'lucide-react';
import AppShell from '../components/layout/AppShell';
import EmptyState from '../components/common/EmptyState';
import Modal from '../components/common/Modal';
import { SkeletonRow } from '../components/common/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { fetchLeaveRequests, reviewLeaveRequest, submitLeaveRequest } from '../services/leaveService';
import { fetchHolidays } from '../services/settingsService';
import { formatLeaveTypeLabel, LEAVE_STATUS, LEAVE_TYPES } from '../utils/constants';
import { countWorkingDays, formatShortDate, toDateKey } from '../utils/date';

const INPUT_CLS = 'h-10 w-full rounded-lg border border-white/10 bg-[#08080A] px-3 text-sm text-white outline-none transition-all focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20';

export default function LeavePage() {
  const { user, profile, companySettings, isAdmin, configured, schemaMissing, timezone } = useAuth();
  const { toast } = useToast();
  const todayKey = toDateKey(new Date(), timezone);
  const currentYear = Number(todayKey.slice(0, 4));

  const [requests, setRequests] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
      toast.error('End date cannot be earlier than start date.');
      return;
    }
    if (applyForm.reason.trim().length < 5) {
      toast.error('Please enter a brief reason (at least 5 characters).');
      return;
    }
    setSaving(true);
    try {
      await submitLeaveRequest(applyForm);
      setApplyOpen(false);
      setApplyForm({ leaveType: 'casual', startDate: todayKey, endDate: todayKey, reason: '' });
      toast.success('Leave application submitted successfully.');
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to submit leave request.');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!reviewModal) return;
    setSaving(true);
    try {
      await reviewLeaveRequest({
        leaveRequest: reviewModal.request,
        decision: reviewModal.decision,
        comment: reviewModal.comment,
      });
      toast.success(`Leave request ${reviewModal.decision}. Email notification triggered.`);
      setReviewModal(null);
      await loadData();
    } catch (err) {
      toast.error(err?.message || 'Unable to process leave review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell pageTitle="Leave Management">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Leave Management</h1>
          <p className="mt-1 text-sm text-zinc-400">
            {isAdmin ? 'Review, approve, or reject employee leave requests' : 'Apply for leave and track your balance and approvals'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setApplyOpen(true)}
          disabled={!configured || schemaMissing}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-orange-500 px-4 text-[13px] font-semibold text-zinc-950 shadow-sm shadow-orange-500/20 hover:bg-orange-400 disabled:opacity-60 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" /> Apply for Leave
        </button>
      </div>

      {error && (
        <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>
      )}

      {!isAdmin && (
        <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
            <span className="text-xs font-medium text-zinc-400">Casual Leave</span>
            <p className="mt-2 text-3xl font-bold text-white tabular-nums">{leaveBalance.casual}</p>
            <p className="mt-1 text-xs text-zinc-500">of {companySettings?.casual_leave_quota ?? 12} days remaining</p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
            <span className="text-xs font-medium text-zinc-400">Sick Leave</span>
            <p className="mt-2 text-3xl font-bold text-white tabular-nums">{leaveBalance.sick}</p>
            <p className="mt-1 text-xs text-zinc-500">of {companySettings?.sick_leave_quota ?? 12} days remaining</p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
            <span className="text-xs font-medium text-zinc-400">Personal Leave</span>
            <p className="mt-2 text-3xl font-bold text-white tabular-nums">{leaveBalance.personal}</p>
            <p className="mt-1 text-xs text-zinc-500">of {companySettings?.personal_leave_quota ?? 6} days remaining</p>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-[#0E0E10] p-5">
            <span className="text-xs font-medium text-zinc-400">Unpaid Leave Used</span>
            <p className="mt-2 text-3xl font-bold text-orange-400 tabular-nums">{leaveBalance.unpaidUsed}</p>
            <p className="mt-1 text-xs text-zinc-500">Approved days this year</p>
          </div>
        </div>
      )}

      <div className="mb-5 inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#08080A] p-1">
        {['all', 'pending', 'approved', 'rejected'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-all ${
              statusFilter === st ? 'bg-[#18181D] text-white ring-1 ring-white/10' : 'text-zinc-400 hover:text-white'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      <section className="rounded-xl border border-white/[0.08] bg-[#0E0E10] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-white/[0.08] bg-[#08080A]/80 text-xs font-medium text-zinc-400">
              <tr>
                {isAdmin && <th className="px-4 py-3">Employee</th>}
                <th className="px-4 py-3">Leave Type</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3 text-right">Days</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Applied</th>
                <th className="px-4 py-3">Status</th>
                {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading ? (
                <>
                  <SkeletonRow cols={isAdmin ? 8 : 6} />
                  <SkeletonRow cols={isAdmin ? 8 : 6} />
                </>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 6}>
                    <EmptyState icon={CalendarDays} title="No leave requests" description="Submitted leave applications will appear here." />
                  </td>
                </tr>
              ) : (
                requests.map((req) => (
                  <tr key={req.id} className="hover:bg-white/[0.03]">
                    {isAdmin && (
                      <td className="px-4 py-3">
                        <p className="font-semibold text-white">{req.profile?.full_name || 'Employee'}</p>
                        <p className="text-xs text-zinc-400">{req.profile?.department?.name || req.profile?.email}</p>
                      </td>
                    )}
                    <td className="px-4 py-3 font-medium text-zinc-100 whitespace-nowrap">{formatLeaveTypeLabel(req.leave_type)}</td>
                    <td className="px-4 py-3 text-zinc-300 tabular-nums whitespace-nowrap">
                      {formatShortDate(req.start_date, timezone)} – {formatShortDate(req.end_date, timezone)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-white tabular-nums">{req.number_of_days}</td>
                    <td className="px-4 py-3 max-w-xs text-zinc-300">
                      <p>{req.reason}</p>
                      {req.admin_comment && <p className="mt-1 text-xs text-zinc-500">Admin note: {req.admin_comment}</p>}
                    </td>
                    <td className="px-4 py-3 text-zinc-400 tabular-nums whitespace-nowrap">{formatShortDate(req.created_at, timezone)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="text-xs font-semibold" style={{ color: LEAVE_STATUS[req.status]?.color }}>
                        {LEAVE_STATUS[req.status]?.label || req.status}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {req.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setReviewModal({ request: req, decision: 'approved', comment: '' })}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-500 px-2.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
                            >
                              <Check className="h-3.5 w-3.5" /> Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => setReviewModal({ request: req, decision: 'rejected', comment: '' })}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06]"
                            >
                              <X className="h-3.5 w-3.5" /> Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-zinc-500">Reviewed</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {applyOpen && (
        <Modal
          title="Apply for Leave"
          description="Overlapping dates and non-working holidays are checked automatically."
          onClose={() => setApplyOpen(false)}
          footer={
            <>
              <button type="button" onClick={() => setApplyOpen(false)} className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-4 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06]">
                Cancel
              </button>
              <button type="submit" form="leave-form" disabled={saving} className="h-9 rounded-lg bg-orange-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-orange-400 disabled:opacity-60">
                {saving ? 'Submitting...' : 'Submit Application'}
              </button>
            </>
          }
        >
          <form id="leave-form" className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleApply}>
            <div className="sm:col-span-2">
              <label htmlFor="lv-type" className="mb-1.5 block text-xs font-medium text-zinc-300">Leave type</label>
              <select id="lv-type" className={INPUT_CLS} value={applyForm.leaveType} onChange={(e) => setApplyForm({ ...applyForm, leaveType: e.target.value })}>
                {LEAVE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="lv-start" className="mb-1.5 block text-xs font-medium text-zinc-300">Start date</label>
              <input id="lv-start" type="date" className={INPUT_CLS} required value={applyForm.startDate} onChange={(e) => setApplyForm({ ...applyForm, startDate: e.target.value })} />
            </div>
            <div>
              <label htmlFor="lv-end" className="mb-1.5 block text-xs font-medium text-zinc-300">End date</label>
              <input id="lv-end" type="date" className={INPUT_CLS} required value={applyForm.endDate} onChange={(e) => setApplyForm({ ...applyForm, endDate: e.target.value })} />
            </div>
            <div className="sm:col-span-2 rounded-lg border border-white/[0.08] bg-[#08080A] px-3.5 py-2.5 text-xs text-zinc-400">
              Calculated working days (excluding holidays & weekly offs): <strong className="text-orange-400 tabular-nums">{estimatedDays}</strong>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="lv-reason" className="mb-1.5 block text-xs font-medium text-zinc-300">Reason</label>
              <textarea
                id="lv-reason"
                rows={3}
                required
                className="w-full rounded-lg border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
                value={applyForm.reason}
                onChange={(e) => setApplyForm({ ...applyForm, reason: e.target.value })}
                placeholder="State the reason for your leave request..."
              />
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
              <button type="button" onClick={() => setReviewModal(null)} className="h-9 rounded-lg border border-white/10 bg-[#08080A] px-4 text-xs font-semibold text-zinc-200 hover:bg-white/[0.06]">
                Cancel
              </button>
              <button
                type="submit"
                form="review-form"
                disabled={saving}
                className={`h-9 rounded-lg px-4 text-xs font-semibold disabled:opacity-60 ${
                  reviewModal.decision === 'approved' ? 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400' : 'bg-red-500 text-white hover:bg-red-400'
                }`}
              >
                {saving ? 'Updating...' : `Confirm ${reviewModal.decision === 'approved' ? 'Approval' : 'Rejection'}`}
              </button>
            </>
          }
        >
          <p className="mb-4 text-sm text-zinc-400">
            <strong className="text-white">{reviewModal.request.profile?.full_name}</strong> · {formatLeaveTypeLabel(reviewModal.request.leave_type)} ·{' '}
            {formatShortDate(reviewModal.request.start_date, timezone)} to {formatShortDate(reviewModal.request.end_date, timezone)} ({reviewModal.request.number_of_days}d)
          </p>
          <form id="review-form" onSubmit={handleReviewSubmit}>
            <label htmlFor="rev-comment" className="mb-1.5 block text-xs font-medium text-zinc-300">Admin comment (optional)</label>
            <textarea
              id="rev-comment"
              rows={3}
              className="w-full rounded-lg border border-white/10 bg-[#08080A] px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
              value={reviewModal.comment}
              onChange={(e) => setReviewModal({ ...reviewModal, comment: e.target.value })}
              placeholder="Add a note for the employee..."
            />
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
