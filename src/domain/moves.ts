import { isInRange } from './dates';
import { buildPlan } from './plan';
import type { DayEntry, Goal, ISODate } from './types';

export type MoveError = 'nothingToMove' | 'outsideGoal' | 'busy' | 'planChanged';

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
  // На этом дне плана не видно, но занять его нельзя: пропала бы отметка о его переносе
  const target = others.find((entry) => entry.date === to);
  if (target?.status === 'moved' || target?.status === 'excused') return 'planChanged';
  if (plan.has(to) || others.some((entry) => entry.date === to)) return 'busy';
  return null;
}

/** Что в этот день запланировано у других целей. */
export function getOtherPlans(
  goals: Goal[],
  entries: DayEntry[],
  goalId: Goal['id'],
  date: ISODate,
): { goal: Goal; time: string | null }[] {
  return goals.flatMap((goal) => {
    const item = goal.id === goalId ? undefined : buildPlan(goal, entries).get(date);
    return item ? [{ goal, time: item.time }] : [];
  });
}

/** Перенос нельзя изменить или удалить, пока на новом дне стоит отметка. */
export function isMoveLocked(entry: DayEntry, entries: DayEntry[]): boolean {
  const target = entry.status === 'moved' ? entry.movedTo?.date : undefined;
  return (
    target !== undefined &&
    entries.some((other) => other.goalId === entry.goalId && other.date === target)
  );
}
