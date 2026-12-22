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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-white">{getMonthLabel(year, monthIndex)}</h3>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Previous month"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.06] transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Next month"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#08080A] px-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.06] transition-colors"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {WEEKDAY_HEADERS.map((name) => (
          <div key={name} className="py-1.5 text-center text-[11px] font-semibold text-zinc-500">
            {name}
          </div>
        ))}
        {cells.map((cell) => {
          if (cell.type === 'empty') {
            return <div key={cell.key} className="min-h-[60px] sm:min-h-[74px]" />;
          }
          const selected = selectedDate === cell.dateKey;
          const style = cell.meta
            ? {
                backgroundColor: cell.meta.bg,
                borderColor: selected ? '#f97316' : cell.meta.border,
                color: cell.meta.color,
              }
            : undefined;
          return (
            <button
              key={cell.key}
              type="button"
              style={style}
              onClick={() => onSelectDate?.(cell.dateKey)}
              aria-label={`${cell.dateKey}${cell.label ? `: ${cell.label}` : ''}`}
              className={`flex min-h-[60px] sm:min-h-[74px] flex-col justify-between rounded-lg border p-1.5 sm:p-2 text-left transition-all ${
                selected
                  ? 'border-orange-500 ring-2 ring-orange-500/25'
                  : 'border-white/[0.08] bg-[#08080A] text-zinc-300 hover:border-orange-500/60'
              }`}
            >
              <span className={`text-xs font-semibold tabular-nums ${cell.isToday ? 'underline decoration-2 decoration-orange-400 underline-offset-2' : ''}`}>
                {cell.day}
              </span>
              {cell.label && (
                <span className="truncate text-[10px] sm:text-[11px] font-semibold leading-tight">
                  {cell.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.08] pt-3.5 text-xs text-zinc-400">
        {LEGEND_KEYS.map((key) => {
          const item = ATTENDANCE_STATUS[key];
          return (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm border"
                style={{ backgroundColor: item.bg, borderColor: item.border }}
              />
              {item.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}
