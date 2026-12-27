import { listDates } from './dates';
import { buildPlan, type PlannedItem } from './plan';
import type { DayEntry, EntryStatus, Goal, ISODate, Quality } from './types';

export type DayState =
  | 'none'
  | 'planned'
  | 'unmarked'
  | Quality
  | 'contributed'
  | 'missed'
  | 'moved'
  | 'excused';

export interface Day {
  date: ISODate;
  state: DayState;
  isToday: boolean;
  /** У перенесённого дня плана нет: занятие считается на новом дне */
  planned: PlannedItem | null;
  entry: DayEntry | null;
}

function getState(goal: Goal, day: Omit<Day, 'state'>, today: ISODate): DayState {
  const { entry, planned, date } = day;
  if (entry) {
    if (entry.status !== 'done') return entry.status;
    return goal.kind === 'savings' ? 'contributed' : (entry.quality ?? 'good');
  }
  if (!planned) return 'none';
  return date < today ? 'unmarked' : 'planned';
}

/** Все дни от начала до конца цели. */
export function getGoalDays(goal: Goal, entries: DayEntry[], today: ISODate): Day[] {
  const plan = buildPlan(goal, entries);
  const entryByDate = new Map(
    entries.filter((entry) => entry.goalId === goal.id).map((entry) => [entry.date, entry]),
  );

  return listDates(goal).map((date) => {
    const day = {
      date,
      isToday: date === today,
      planned: plan.get(date) ?? null,
      entry: entryByDate.get(date) ?? null,
    };
    return { ...day, state: getState(goal, day, today) };
  });
}

/**
 * День входит в подсчёты: он в плане или сделан сверх плана.
 * «Не учитывать» и перенесённые на другой день не входят.
 */
export function isCounted({ planned, state, entry }: Day): boolean {
  return state !== 'excused' && (planned !== null || entry?.status === 'done');
}

/** Какие отметки можно поставить в этот день. */
export function getAllowedStatuses(day: Day, today: ISODate): EntryStatus[] {
  // Перенесённый день остаётся доступным для изменения, хотя плана на нём уже нет
  const hasPlan = day.planned !== null || day.entry?.status === 'moved';
  if (day.date > today) return hasPlan ? ['moved', 'excused'] : [];
  return hasPlan ? ['done', 'missed', 'moved', 'excused'] : ['done'];
}
