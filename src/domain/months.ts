import { getLastDayOfMonth } from './dates';
import type { Day } from './days';
import type { ISODate } from './types';

export interface Month {
  /** YYYY-MM */
  id: string;
  isCurrent: boolean;
  isFuture: boolean;
  /** Все дни месяца. day равен null, если день вне срока цели */
  cells: { date: ISODate; day: Day | null }[];
  done: number;
  /** Без перенесённых на другой день и «Не учитывать» */
  planned: number;
}

/** Раскладывает дни цели по месяцам, от первого до последнего. */
export function getMonths(days: Day[], today: ISODate): Month[] {
  const byMonth = Map.groupBy(days, (day) => day.date.slice(0, 7));
  return Array.from(byMonth, ([id, monthDays]) => {
    const byDate = new Map(monthDays.map((day) => [day.date, day]));
    const planned = monthDays.filter((day) => day.planned && day.state !== 'excused');
    const cells = Array.from({ length: getLastDayOfMonth(`${id}-01`) }, (_, index) => {
      const date = `${id}-${String(index + 1).padStart(2, '0')}`;
      return { date, day: byDate.get(date) ?? null };
    });
    return {
      id,
      isCurrent: today.startsWith(id),
      isFuture: id > today.slice(0, 7),
      cells,
      done: planned.filter((day) => day.entry?.status === 'done').length,
      planned: planned.length,
    };
  });
}
