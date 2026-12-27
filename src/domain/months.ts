import { getLastDayOfMonth } from './dates';
import { isCounted, type Day } from './days';
import type { ISODate } from './types';

export interface Month {
  /** YYYY-MM */
  id: string;
  isCurrent: boolean;
  isFuture: boolean;
  /** Все дни месяца. day равен null, если день вне срока цели */
  cells: { date: ISODate; day: Day | null }[];
  /** Сделанные занятия: в одном дне их бывает несколько */
  done: number;
  /** По плану и сделанное сверх него, без «Не учитывать» */
  planned: number;
}

/** Раскладывает дни цели по месяцам, от первого до последнего. */
export function getMonths(days: Day[], today: ISODate): Month[] {
  const byMonth = Map.groupBy(days, (day) => day.date.slice(0, 7));
  return Array.from(byMonth, ([id, monthDays]) => {
    const byDate = new Map(monthDays.map((day) => [day.date, day]));
    const marks = monthDays
      .filter(isCounted)
      .flatMap((day) => day.activities.map(({ mark }) => mark));
    const cells = Array.from({ length: getLastDayOfMonth(`${id}-01`) }, (_, index) => {
      const date = `${id}-${String(index + 1).padStart(2, '0')}`;
      return { date, day: byDate.get(date) ?? null };
    });
    return {
      id,
      isCurrent: today.startsWith(id),
      isFuture: id > today.slice(0, 7),
      cells,
      done: marks.filter((mark) => mark !== null && mark !== 'missed').length,
      planned: marks.length,
    };
  });
}
