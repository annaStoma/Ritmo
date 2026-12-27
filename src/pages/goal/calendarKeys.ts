import { addMonths } from 'date-fns';
import { fromISODate, getWeekday, shiftDate, toISODate, type DateRange } from '../../domain/dates';
import type { ISODate } from '../../domain/types';

/** Ближайший к дате день внутри срока. */
export function clampDate(date: ISODate, { start, end }: DateRange): ISODate {
  if (date < start) return start;
  return date > end ? end : date;
}

function getTarget(key: string, date: ISODate): ISODate | null {
  switch (key) {
    case 'ArrowLeft':
      return shiftDate(date, -1);
    case 'ArrowRight':
      return shiftDate(date, 1);
    case 'ArrowUp':
      return shiftDate(date, -7);
    case 'ArrowDown':
      return shiftDate(date, 7);
    case 'Home':
      return shiftDate(date, 1 - getWeekday(date));
    case 'End':
      return shiftDate(date, 7 - getWeekday(date));
    case 'PageUp':
      return toISODate(addMonths(fromISODate(date), -1));
    case 'PageDown':
      return toISODate(addMonths(fromISODate(date), 1));
    default:
      return null;
  }
}

/** Куда перейти по клавише. null, если клавиша не для календаря. */
export function getDateByKey(key: string, date: ISODate, range: DateRange): ISODate | null {
  const target = getTarget(key, date);
  return target && clampDate(target, range);
}
