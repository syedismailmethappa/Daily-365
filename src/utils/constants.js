export const ATTENDANCE_STATUS = {
  present: { label: 'Present', color: '#4ade80', bg: 'rgba(34, 197, 94, 0.12)', border: 'rgba(74, 222, 128, 0.28)' },
  late: { label: 'Late', color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.12)', border: 'rgba(251, 191, 36, 0.28)' },
  absent: { label: 'Absent', color: '#f87171', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(248, 113, 113, 0.28)' },
  half_day: { label: 'Half-day', color: '#fb923c', bg: 'rgba(249, 115, 22, 0.14)', border: 'rgba(251, 146, 60, 0.32)' },
  leave: { label: 'Approved Leave', color: '#fdba74', bg: 'rgba(249, 115, 22, 0.10)', border: 'rgba(253, 186, 116, 0.24)' },
  holiday: { label: 'Holiday', color: '#d4d4d8', bg: 'rgba(255, 255, 255, 0.06)', border: 'rgba(255, 255, 255, 0.14)' },
  weekly_off: { label: 'Weekly Off', color: '#71717a', bg: 'rgba(255, 255, 255, 0.025)', border: 'rgba(255, 255, 255, 0.07)' },
};

export const LEAVE_TYPES = [
  { value: 'casual', label: 'Casual Leave' },
  { value: 'sick', label: 'Sick Leave' },
  { value: 'personal', label: 'Personal Leave' },
  { value: 'unpaid', label: 'Unpaid Leave' },
];

export const LEAVE_STATUS = {
  pending: { label: 'Pending', color: '#fbbf24' },
  approved: { label: 'Approved', color: '#4ade80' },
  rejected: { label: 'Rejected', color: '#f87171' },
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
