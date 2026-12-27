import { addMonths } from 'date-fns';
import { countDays, fromISODate, isRangeInside, shiftDate, toISODate, type DateRange } from './dates';
import type { AppData, Goal, ISODate, Period } from './types';

export type PeriodPreset = 'year' | 'halfYear' | 'quarter' | 'custom';

const PRESET_MONTHS = { year: 12, halfYear: 6, quarter: 3 };

export function getPresetEnd(preset: Exclude<PeriodPreset, 'custom'>, start: ISODate): ISODate {
  return shiftDate(toISODate(addMonths(fromISODate(start), PRESET_MONTHS[preset])), -1);
}

/** 1 января этого года, а в декабре уже следующего. */
export function getDefaultPeriodStart(today: ISODate): ISODate {
  const year = Number(today.slice(0, 4));
  return `${today.slice(5, 7) === '12' ? year + 1 : year}-01-01`;
}

export interface PeriodProgress {
  phase: 'future' | 'active' | 'ended';
  total: number;
  /** Полностью прошедшие дни, без сегодняшнего */
  passed: number;
}

export function getPeriodProgress(period: DateRange, today: ISODate): PeriodProgress {
  const total = countDays(period);
  if (today < period.start) return { phase: 'future', total, passed: 0 };
  if (today > period.end) return { phase: 'ended', total, passed: total };
  return { phase: 'active', total, passed: countDays({ start: period.start, end: today }) - 1 };
}

/** Сначала текущие, потом будущие по порядку, в конце завершённые, начиная с недавних. */
export function sortPeriods(periods: Period[], today: ISODate): Period[] {
  const order = { active: 0, future: 1, ended: 2 };
  return periods
    .map((period) => ({ period, phase: getPeriodProgress(period, today).phase }))
    .sort((a, b) => {
      if (a.phase !== b.phase) return order[a.phase] - order[b.phase];
      if (a.phase === 'ended') return b.period.end.localeCompare(a.period.end);
      return a.period.start.localeCompare(b.period.start);
    })
    .map(({ period }) => period);
}

export type PeriodDatesError = 'badStart' | 'badEnd' | 'endBeforeStart';

// Пока год набирают с клавиатуры, поле даты успевает отдать 0002 и 0020
const isReasonable = (date: ISODate) => date >= '2000-01-01' && date <= '2100-12-31';

export function validatePeriodDates({ start, end }: DateRange): PeriodDatesError | null {
  if (!isReasonable(start)) return 'badStart';
  if (!isReasonable(end)) return 'badEnd';
  return end < start ? 'endBeforeStart' : null;
}

/** Цели периода, которые не помещаются в новые даты. */
export function getGoalsOutside(goals: Goal[], periodId: string, range: DateRange): Goal[] {
  return goals.filter((goal) => goal.periodId === periodId && !isRangeInside(goal, range));
}

export function savePeriod(data: AppData, period: Period): AppData {
  const exists = data.periods.some(({ id }) => id === period.id);
  const periods = exists
    ? data.periods.map((item) => (item.id === period.id ? period : item))
    : [...data.periods, period];
  return { ...data, periods };
}

/** Удаляет период вместе с его целями и их отметками. */
export function removePeriod(data: AppData, periodId: string): AppData {
  const goalIds = new Set(
    data.goals.filter((goal) => goal.periodId === periodId).map((goal) => goal.id),
  );
  return {
    ...data,
    periods: data.periods.filter((period) => period.id !== periodId),
    goals: data.goals.filter((goal) => !goalIds.has(goal.id)),
    entries: data.entries.filter((entry) => !goalIds.has(entry.goalId)),
  };
}
