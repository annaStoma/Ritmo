import { addDays, differenceInCalendarDays, format, getDaysInMonth, getISODay, parseISO } from 'date-fns';
import type { ISODate } from './types';

export interface DateRange {
  start: ISODate;
  end: ISODate;
}

/** День по местному времени. toISOString() здесь нельзя: он переводит в UTC. */
export function toISODate(date: Date): ISODate {
  return format(date, 'yyyy-MM-dd');
}

/** parseISO, в отличие от new Date(), читает дату без времени как местную полночь. */
export function fromISODate(date: ISODate): Date {
  return parseISO(date);
}

export function shiftDate(date: ISODate, days: number): ISODate {
  return toISODate(addDays(fromISODate(date), days));
}

/** 1 = понедельник, 7 = воскресенье */
export function getWeekday(date: ISODate): number {
  return getISODay(fromISODate(date));
}

export function getLastDayOfMonth(date: ISODate): number {
  return getDaysInMonth(fromISODate(date));
}

/** Длина в днях, считая оба края. */
export function countDays({ start, end }: DateRange): number {
  return differenceInCalendarDays(fromISODate(end), fromISODate(start)) + 1;
}

export function listDates({ start, end }: DateRange): ISODate[] {
  const dates: ISODate[] = [];
  for (let date = start; date <= end; date = shiftDate(date, 1)) dates.push(date);
  return dates;
}

export function isInRange(date: ISODate, { start, end }: DateRange): boolean {
  return start <= date && date <= end;
}

export function isRangeInside(inner: DateRange, outer: DateRange): boolean {
  return inner.start <= inner.end && outer.start <= inner.start && inner.end <= outer.end;
}
