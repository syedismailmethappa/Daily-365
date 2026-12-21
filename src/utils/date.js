export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

/**
 * Format a Date or ISO timestamp into YYYY-MM-DD in the given IANA timezone.
 */
export function toDateKey(input = new Date(), timeZone = DEFAULT_TIMEZONE) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

export function getMonthKey(input = new Date(), timeZone = DEFAULT_TIMEZONE) {
  return toDateKey(input, timeZone).slice(0, 7);
}

export function formatDisplayDate(dateInput, timeZone = DEFAULT_TIMEZONE) {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
    ? new Date(`${dateInput}T12:00:00Z`)
    : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatShortDate(dateInput, timeZone = DEFAULT_TIMEZONE) {
  if (!dateInput) return '—';
  const date = typeof dateInput === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
    ? new Date(`${dateInput}T12:00:00Z`)
    : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatTime(isoString, timeZone = DEFAULT_TIMEZONE) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatDateTime(isoString, timeZone = DEFAULT_TIMEZONE) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function formatMinutes(totalMinutes) {
  const mins = Number(totalMinutes || 0);
  if (!Number.isFinite(mins) || mins <= 0) return '0h 00m';
  const rounded = Math.round(mins);
  const hours = Math.floor(rounded / 60);
  const rem = rounded % 60;
  return `${hours}h ${String(rem).padStart(2, '0')}m`;
}

export function minutesToDecimalHours(totalMinutes) {
  const mins = Number(totalMinutes || 0);
  if (!Number.isFinite(mins) || mins <= 0) return '0.00';
  return (mins / 60).toFixed(2);
}

export function formatTimeOfDay(timeString) {
  if (!timeString) return '—';
  const [hStr = '0', mStr = '0'] = String(timeString).split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function getMonthBounds(year, monthIndex) {
  const start = new Date(Date.UTC(year, monthIndex, 1));
  const end = new Date(Date.UTC(year, monthIndex + 1, 0));
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
    daysInMonth: end.getUTCDate(),
    firstWeekdayIso: ((start.getUTCDay() + 6) % 7) + 1, // 1=Mon .. 7=Sun
  };
}

export function getIsoWeekday(dateKey) {
  const d = new Date(`${dateKey}T12:00:00Z`);
  return ((d.getUTCDay() + 6) % 7) + 1; // 1=Mon..7=Sun
}

export function enumerateDateRange(startDate, endDate) {
  const dates = [];
  if (!startDate || !endDate || endDate < startDate) return dates;
  const cursor = new Date(`${startDate}T12:00:00Z`);
  const end = new Date(`${endDate}T12:00:00Z`);
  let guard = 0;
  while (cursor <= end && guard < 370) {
    dates.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard += 1;
  }
  return dates;
}

export function countWorkingDays(startDate, endDate, weeklyWorkingDays = [1, 2, 3, 4, 5, 6], holidaySet = new Set()) {
  const workingSet = new Set(weeklyWorkingDays);
  return enumerateDateRange(startDate, endDate).filter(
    (day) => workingSet.has(getIsoWeekday(day)) && !holidaySet.has(day),
  ).length;
}

export function getMonthLabel(year, monthIndex) {
  return new Intl.DateTimeFormat('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, monthIndex, 15)));
}

/**
 * Convert a local date + time (YYYY-MM-DD + HH:MM) in a fixed timezone (default IST +05:30) to UTC ISO string.
 */
export function localDateTimeToUtcIso(dateKey, timeValue, timeZone = DEFAULT_TIMEZONE) {
  if (!dateKey || !timeValue) return null;
  const hhmm = timeValue.slice(0, 5);
  if (timeZone === 'Asia/Kolkata') {
    const dt = new Date(`${dateKey}T${hhmm}:00+05:30`);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  }
  const dt = new Date(`${dateKey}T${hhmm}:00Z`);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

export function utcIsoToLocalTimeInput(isoString, timeZone = DEFAULT_TIMEZONE) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return `${map.hour}:${map.minute}`;
}

/**
 * Calculate scheduled net working minutes from a schedule record.
 */
export function getScheduledWorkMinutes(schedule) {
  if (!schedule?.start_time || !schedule?.end_time) return 480;
  const [sh, sm] = schedule.start_time.split(':').map(Number);
  const [eh, em] = schedule.end_time.split(':').map(Number);
  let diff = (eh * 60 + em) - (sh * 60 + sm);
  if (schedule.is_overnight || diff <= 0) diff += 1440;
  return Math.max(0, diff - Number(schedule.break_duration_minutes || 0));
}

/**
 * Escape CSV field safely and trigger browser download (prevents formula injection).
 */
export function exportToCsv(filename, headers, rows) {
  const safeCell = (raw) => {
    let text = String(raw ?? '');
    if (/^[=+\-@\t\r]/.test(text)) {
      text = `'${text}`;
    }
    return `"${text.replace(/"/g, '""')}"`;
  };
  const lines = [
    headers.map(safeCell).join(','),
    ...rows.map((row) => row.map(safeCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
