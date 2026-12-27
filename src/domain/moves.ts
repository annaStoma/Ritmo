import { isInRange } from './dates';
import { buildPlan } from './plan';
import type { DayEntry, Goal, ISODate } from './types';

export type MoveError = 'nothingToMove' | 'outsideGoal' | 'busy';

/** Можно ли перенести занятие с дня from на день to. null, если можно. */
export function validateMove(
  goal: Goal,
  entries: DayEntry[],
  from: ISODate,
  to: ISODate,
): MoveError | null {
  // Перенос с этого дня мог уже быть: проверяем так, будто его ещё нет
  const others = entries.filter((entry) => entry.goalId === goal.id && entry.date !== from);
  const plan = buildPlan(goal, others);
  if (!plan.has(from)) return 'nothingToMove';
  if (!isInRange(to, goal)) return 'outsideGoal';
  if (plan.has(to) || others.some((entry) => entry.date === to)) return 'busy';
  return null;
}

/** Перенос нельзя изменить или удалить, пока на новом дне стоит отметка. */
export function isMoveLocked(entry: DayEntry, entries: DayEntry[]): boolean {
  const target = entry.status === 'moved' ? entry.movedTo?.date : undefined;
  return (
    target !== undefined &&
    entries.some((other) => other.goalId === entry.goalId && other.date === target)
  );
}
