import { format } from 'date-fns';
import { ru } from 'date-fns/locale/ru';
import { fromISODate, type DateRange } from '../domain/dates';
import type { ISODate } from '../domain/types';

export function formatDate(date: ISODate, pattern = 'd MMMM yyyy'): string {
  return format(fromISODate(date), pattern, { locale: ru });
}

/** «1 января – 31 декабря 2027», а если годы разные, то год пишется дважды. */
export function formatRange({ start, end }: DateRange): string {
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${formatDate(start, sameYear ? 'd MMMM' : 'd MMMM yyyy')} – ${formatDate(end)}`;
}
