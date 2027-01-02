import { getLastDayOfMonth, type DateRange } from './dates';
import { isCounted, type Day } from './days';
import type { ISODate } from './types';

export interface Month {
  /** YYYY-MM */
  id: string;
  isCurrent: boolean;
  isFuture: boolean;
  /** В этом месяце у задачи нет ни одного дня. Его дни нельзя открыть */
  isOutside: boolean;
  /** Все дни месяца. day равен null, если день вне срока цели */
  cells: { date: ISODate; day: Day | null }[];
  /** Сделанные занятия: в одном дне их бывает несколько */
  done: number;
  /** По плану и сделанное сверх него, без «Не учитывать» */
  planned: number;
}

/** Годы, на которые приходится срок. */
export function getYears({ start, end }: DateRange): string[] {
  const first = Number(start.slice(0, 4));
  const last = Number(end.slice(0, 4));
  return Array.from({ length: last - first + 1 }, (_, index) => String(first + index));
}

/** Есть ли на дне что-нибудь: план, отметка или перенос. */
const isUsed = ({ planned, entry }: Day) => planned !== null || entry !== null;

/**
 * Раскладывает дни задачи по месяцам года. Месяцев всегда двенадцать.
 * С isOnlyUsed месяцы без плана и отметок считаются пустыми: у дел по датам таких большинство.
 */
export function getMonths(days: Day[], today: ISODate, year: string, isOnlyUsed = false): Month[] {
  const byMonth = Map.groupBy(days, (day) => day.date.slice(0, 7));
  return Array.from({ length: 12 }, (_, month) => {
    const id = `${year}-${String(month + 1).padStart(2, '0')}`;
    const allDays = byMonth.get(id) ?? [];
    const monthDays = isOnlyUsed && !allDays.some(isUsed) ? [] : allDays;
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
      isOutside: monthDays.length === 0,
      cells,
      done: marks.filter((mark) => mark !== null && mark !== 'missed').length,
      planned: marks.length,
    };
  });
}
