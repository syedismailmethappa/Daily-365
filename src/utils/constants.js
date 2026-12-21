export const ATTENDANCE_STATUS = {
  present: { label: 'Present', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  late: { label: 'Late', color: '#b45309', bg: '#fefce8', border: '#fde68a' },
  absent: { label: 'Absent', color: '#dc2626', bg: '#fef2f2', border: '#fecaca' },
  half_day: { label: 'Half-day', color: '#c2410c', bg: '#fff7ed', border: '#fed7aa' },
  leave: { label: 'Approved Leave', color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe' },
  holiday: { label: 'Holiday', color: '#475569', bg: '#f1f5f9', border: '#cbd5e1' },
  weekly_off: { label: 'Weekly Off', color: '#64748b', bg: '#f8fafc', border: '#e2e8f0' },
};

export const LEAVE_TYPES = [
  { value: 'casual', label: 'Casual Leave' },
  { value: 'sick', label: 'Sick Leave' },
  { value: 'personal', label: 'Personal Leave' },
  { value: 'unpaid', label: 'Unpaid Leave' },
];

export const LEAVE_STATUS = {
  pending: { label: 'Pending', color: '#b45309' },
  approved: { label: 'Approved', color: '#16a34a' },
  rejected: { label: 'Rejected', color: '#dc2626' },
};

export const WEEKDAYS = [
  { iso: 1, short: 'Mon', label: 'Monday' },
  { iso: 2, short: 'Tue', label: 'Tuesday' },
  { iso: 3, short: 'Wed', label: 'Wednesday' },
  { iso: 4, short: 'Thu', label: 'Thursday' },
  { iso: 5, short: 'Fri', label: 'Friday' },
  { iso: 6, short: 'Sat', label: 'Saturday' },
  { iso: 7, short: 'Sun', label: 'Sunday' },
];

export const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
];

export function formatStatusLabel(status) {
  return ATTENDANCE_STATUS[status]?.label || status || '—';
}

export function formatLeaveTypeLabel(type) {
  return LEAVE_TYPES.find((item) => item.value === type)?.label || type || '—';
}
