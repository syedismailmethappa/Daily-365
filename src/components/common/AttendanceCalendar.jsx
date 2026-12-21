import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ATTENDANCE_STATUS } from '../../utils/constants';
import { getIsoWeekday, getMonthBounds, getMonthLabel } from '../../utils/date';

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const LEGEND_KEYS = ['present', 'absent', 'late', 'leave', 'holiday', 'half_day'];

export default function AttendanceCalendar({
  year,
  monthIndex,
  onPrevMonth,
  onNextMonth,
  recordsByDate,
  holidaysByDate,
  weeklyWorkingDays = [1, 2, 3, 4, 5, 6],
  selectedDate,
  onSelectDate,
  todayKey,
}) {
  const { daysInMonth, firstWeekdayIso } = getMonthBounds(year, monthIndex);
  const workingSet = new Set(weeklyWorkingDays);
  const leadingBlanks = firstWeekdayIso - 1;
  const cells = [];

  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push({ type: 'empty', key: `blank-${i}` });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const record = recordsByDate?.get(dateKey);
    const holiday = holidaysByDate?.get(dateKey);
    const isWeeklyOff = !workingSet.has(getIsoWeekday(dateKey));

    let statusKey = record?.status || null;
    let label = record ? (ATTENDANCE_STATUS[record.status]?.label || record.status) : '';

    if (!statusKey && holiday) {
      statusKey = 'holiday';
      label = 'Holiday';
    } else if (!statusKey && isWeeklyOff) {
      statusKey = 'weekly_off';
      label = 'Off';
    } else if (!statusKey && todayKey && dateKey < todayKey) {
      statusKey = 'absent';
      label = 'Absent';
    }

    cells.push({
      type: 'day',
      key: dateKey,
      day,
      dateKey,
      statusKey,
      label,
      meta: statusKey ? ATTENDANCE_STATUS[statusKey] : null,
      isToday: dateKey === todayKey,
    });
  }

  return (
    <div>
      <div className="calendar-header">
        <strong style={{ fontFamily: 'var(--d365-font-display)', fontSize: 16 }}>
          {getMonthLabel(year, monthIndex)}
        </strong>
        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onPrevMonth} aria-label="Previous month">
            <ChevronLeft size={15} /> Prev
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onNextMonth} aria-label="Next month">
            Next <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="calendar-grid">
        {WEEKDAY_HEADERS.map((name) => (
          <div key={name} className="calendar-weekday">{name}</div>
        ))}
        {cells.map((cell) => {
          if (cell.type === 'empty') {
            return <div key={cell.key} className="calendar-cell empty" />;
          }
          const selected = selectedDate === cell.dateKey;
          const style = cell.meta
            ? {
                background: cell.meta.bg,
                borderColor: selected ? '#2563eb' : cell.meta.border,
                color: cell.meta.color,
              }
            : undefined;
          return (
            <button
              key={cell.key}
              type="button"
              className={`calendar-cell ${selected ? 'selected' : ''}`}
              style={style}
              onClick={() => onSelectDate?.(cell.dateKey)}
              aria-label={`${cell.dateKey}${cell.label ? `: ${cell.label}` : ''}`}
            >
              <span className="calendar-day-num" style={cell.isToday ? { textDecoration: 'underline' } : undefined}>
                {cell.day}
              </span>
              {cell.label && <span className="calendar-day-status">{cell.label}</span>}
            </button>
          );
        })}
      </div>

      <div className="calendar-legend">
        {LEGEND_KEYS.map((key) => {
          const item = ATTENDANCE_STATUS[key];
          return (
            <span key={key} className="legend-item">
              <span className="legend-swatch" style={{ background: item.bg, borderColor: item.border }} />
              {item.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
