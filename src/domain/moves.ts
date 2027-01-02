import { getWeekday, isInRange, shiftDate } from './dates';
import { getGoalDays } from './days';
import { getMoves, saveEntry } from './entries';
import { buildPlan } from './plan';
import type { AppData, DayEntry, Goal, ISODate } from './types';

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
  return getMoves(entry).some(({ date }) =>
    entries.some((other) => other.goalId === entry.goalId && other.date === date),
  );
}

/** Пропущенные и неотмеченные дни той же недели: занятие вне плана могло быть вместо них. */
export function getMissedInWeek(
  goal: Goal,
  entries: DayEntry[],
  date: ISODate,
  today: ISODate,
): ISODate[] {
  const start = shiftDate(date, 1 - getWeekday(date));
  const week = { start, end: shiftDate(start, 6) };
  return getGoalDays(goal, entries, today)
    .filter((day) => isInRange(day.date, week) && day.date !== date)
    .filter((day) => day.state === 'unmarked' || day.state === 'missed')
    // Если часть занятий сделали или уже перенесли, новый перенос стёр бы это
    .filter((day) => !day.planned?.taken && day.activities.every(({ mark }) => mark === null || mark === 'missed'))
    .map((day) => day.date);
}

/** Сохраняет занятие вместо пропущенного дня: план с него переносится на день занятия. */
export function saveReplacement(
  data: AppData,
  goal: Goal,
  missed: ISODate,
  entry: DayEntry,
  createId: () => string,
): AppData {
  const planned = buildPlan(goal, data.entries).get(missed);
  if (!planned?.time) return saveEntry(data, entry);
  const previous = data.entries.find((item) => item.goalId === goal.id && item.date === missed);
  const comments = [previous?.comment, ...(previous?.activities ?? []).map(({ comment }) => comment)];
  const comment = comments.filter(Boolean).join('\n');
  const move: DayEntry = {
    id: previous?.id ?? createId(),
    goalId: goal.id,
    date: missed,
    status: 'moved',
    movedTo: { date: entry.date, time: planned.time },
    ...(comment && { comment }),
  };
  return saveEntry(saveEntry(data, move), entry);
}
