import type { AppData, DayEntry, Goal, ISODate } from './types';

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

/** Ставит одну и ту же отметку на несколько дней. Уже отмеченные дни не трогает. */
export function markDays(
  data: AppData,
  days: GoalDate[],
  status: 'missed' | 'excused',
  createId: () => string,
): AppData {
  const added = days
    .filter((day) => !data.entries.some((entry) => isSameDay(entry, day)))
    .map(({ goalId, date }): DayEntry => ({ id: createId(), goalId, date, status }));
  return { ...data, entries: [...data.entries, ...added] };
}

/** Время в переносе обязательно, но у взноса его нет. */
export const NO_TIME = '00:00';

export function getMovedTo(goal: Goal, date: ISODate, time: string): DayEntry['movedTo'] {
  return { date, time: goal.kind === 'savings' ? NO_TIME : time };
}
