import { addMonths } from 'date-fns';
import { countDays, fromISODate, shiftDate, toISODate, type DateRange } from './dates';
import { getGoalDays, type Day } from './days';
import type { DayEntry, Goal, ISODate } from './types';

export type TermPreset = 'year' | 'halfYear' | 'quarter' | 'custom';

const PRESET_MONTHS = { year: 12, halfYear: 6, quarter: 3 };

export function getPresetEnd(preset: Exclude<TermPreset, 'custom'>, start: ISODate): ISODate {
  return shiftDate(toISODate(addMonths(fromISODate(start), PRESET_MONTHS[preset])), -1);
}

/** 1 января этого года, а в декабре уже следующего. */
export function getDefaultStart(today: ISODate): ISODate {
  const year = Number(today.slice(0, 4));
  return `${today.slice(5, 7) === '12' ? year + 1 : year}-01-01`;
}

export interface TermProgress {
  phase: 'future' | 'active' | 'ended';
  total: number;
  /** Полностью прошедшие дни, без сегодняшнего */
  passed: number;
}

export function getTermProgress(term: DateRange, today: ISODate): TermProgress {
  const total = countDays(term);
  if (today < term.start) return { phase: 'future', total, passed: 0 };
  if (today > term.end) return { phase: 'ended', total, passed: total };
  return { phase: 'active', total, passed: countDays({ start: term.start, end: today }) - 1 };
}

/** Целые годы, в которые попадают эти даты. */
export function getYearsTerm(dates: ISODate[]): DateRange {
  const years = dates.map((date) => date.slice(0, 4)).sort();
  return { start: `${years[0]}-01-01`, end: `${years.at(-1)}-12-31` };
}

/** Ближайший день дела, который ещё не отмечен. Забытый раньше будущих. */
export function getNextDay(goal: Goal, entries: DayEntry[], today: ISODate): Day | undefined {
  return getGoalDays(goal, entries, today).find(
    ({ state }) => state === 'planned' || state === 'unmarked',
  );
}

export interface GoalGroups {
  /** По порядку добавления */
  active: Goal[];
  /** Сначала те, что раньше начнутся */
  future: Goal[];
  /** Сначала недавние */
  ended: Goal[];
  /** Дела по датам, у которых ещё не всё отмечено. Сначала ближайшие */
  dated: Goal[];
}

export function groupGoals(goals: Goal[], entries: DayEntry[], today: ISODate): GoalGroups {
  const items = goals.map((goal) => {
    const next = goal.kind === 'dates' ? getNextDay(goal, entries, today)?.date : undefined;
    const { phase } = getTermProgress(goal, today);
    const group = goal.kind !== 'dates' ? phase : next ? 'dated' : 'ended';
    return { goal, group, next: next ?? '' };
  });
  const pick = (name: string) => items.filter(({ group }) => group === name);
  const getGoals = (list: typeof items) => list.map(({ goal }) => goal);
  return {
    active: getGoals(pick('active')),
    future: getGoals(pick('future').sort((a, b) => a.goal.start.localeCompare(b.goal.start))),
    ended: getGoals(pick('ended').sort((a, b) => b.goal.end.localeCompare(a.goal.end))),
    dated: getGoals(pick('dated').sort((a, b) => a.next.localeCompare(b.next))),
  };
}

export type TermError = 'badStart' | 'badEnd' | 'endBeforeStart';

// Пока год набирают с клавиатуры, поле даты успевает отдать 0002 и 0020
const isReasonable = (date: ISODate) => date >= '2000-01-01' && date <= '2100-12-31';

export function validateTerm({ start, end }: DateRange): TermError | null {
  if (!isReasonable(start)) return 'badStart';
  if (!isReasonable(end)) return 'badEnd';
  return end < start ? 'endBeforeStart' : null;
}
