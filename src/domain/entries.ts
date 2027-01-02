import type { Activity } from './plan';
import type {
  ActivityMark,
  AppData,
  DayEntry,
  Goal,
  ISODate,
  MoveTarget,
  TakenActivity,
} from './types';

export interface GoalDate {
  goalId: string;
  date: ISODate;
}

const isSameDay = (a: GoalDate, b: GoalDate) => a.goalId === b.goalId && a.date === b.date;

/** На один день цели приходится одна отметка: новая заменяет прежнюю. */
export function saveEntry(data: AppData, entry: DayEntry): AppData {
  return {
    ...data,
    entries: [...data.entries.filter((other) => !isSameDay(other, entry)), entry],
  };
}

export function removeEntry(data: AppData, id: DayEntry['id']): AppData {
  return { ...data, entries: data.entries.filter((entry) => entry.id !== id) };
}

/** Один перенос. Без activity перенесли весь день */
export interface Move extends MoveTarget {
  activity?: TakenActivity;
}

/** Все переносы с этого дня: у каждого занятия он может быть свой. */
export function getMoves({ movedTo, taken }: DayEntry): Move[] {
  if (!taken) return movedTo ? [movedTo] : [];
  return taken.flatMap((activity) =>
    activity.movedTo ? [{ ...activity.movedTo, activity }] : [],
  );
}

export interface DayToMark extends GoalDate {
  /** Занятия без отметки, если остальные занятия дня уже отмечены или перенесены */
  pending?: Activity[];
}

/**
 * Ставит одну и ту же отметку на несколько дней. Готовые отметки не трогает:
 * если отмечена часть занятий дня, «Не было» получают только остальные.
 */
export function markDays(
  data: AppData,
  days: DayToMark[],
  status: 'missed' | 'excused',
  createId: () => string,
): AppData {
  const entries = data.entries.map((entry): DayEntry => {
    const pending = days.find((day) => isSameDay(entry, day))?.pending;
    if (!pending || status !== 'missed') return entry;
    const missed = pending.map((activity): ActivityMark => ({ ...activity, mark: 'missed' }));
    return {
      ...entry,
      status: entry.status === 'done' ? 'done' : 'missed',
      activities: [...(entry.activities ?? []), ...missed],
    };
  });
  const added = days
    .filter((day) => !data.entries.some((entry) => isSameDay(entry, day)))
    .map(({ goalId, date }): DayEntry => ({ id: createId(), goalId, date, status }));
  return { ...data, entries: [...entries, ...added] };
}

/** Время в переносе обязательно, но у взноса его нет. */
export const NO_TIME = '00:00';

export function getMovedTo(goal: Goal, date: ISODate, time: string): MoveTarget {
  return { date, time: goal.kind === 'savings' ? NO_TIME : time };
}
