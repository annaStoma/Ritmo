import { isInRange, shiftDate, type DateRange } from './dates';
import { getMoves } from './entries';
import type { AppData, DayEntry, Goal, ISODate, ScheduleRule } from './types';

/** Отметки целей, которые останутся за новыми датами, в том числе из-за переноса на такой день. */
export function getEntriesOutside(
  entries: DayEntry[],
  goalIds: ReadonlySet<string>,
  range: DateRange,
): DayEntry[] {
  return entries.filter(
    (entry) =>
      goalIds.has(entry.goalId) &&
      (!isInRange(entry.date, range) ||
        getMoves(entry).some((move) => !isInRange(move.date, range))),
  );
}

const max = (a: ISODate, b: ISODate) => (a > b ? a : b);
const min = (a: ISODate, b: ISODate) => (a < b ? a : b);

/**
 * Подгоняет правила под новые даты: обрезает лишнее, а основное расписание,
 * которое доходило до края цели, продлевает. В прошедших днях новых занятий не появляется.
 */
function fitRules(
  rules: ScheduleRule[],
  previous: DateRange,
  next: DateRange,
  today: ISODate,
  createId: () => string,
): ScheduleRule[] {
  return rules.flatMap((rule) => {
    const fitted = [rule];
    if (rule.type === 'base') {
      if (rule.from === previous.start) {
        fitted[0] = { ...rule, from: min(rule.from, max(next.start, today)) };
      }
      if (rule.to === previous.end && next.end > previous.end) {
        const isEndedBefore = previous.end < shiftDate(today, -1);
        if (!isEndedBefore) fitted[0] = { ...rule, ...fitted[0], to: next.end };
        else fitted.push({ ...rule, id: createId(), from: today, to: next.end });
      }
    }
    return fitted
      .map((item) => ({ ...item, from: max(item.from, next.start), to: min(item.to, next.end) }))
      .filter((item) => item.from <= item.to);
  });
}

/** Меняет срок задачи вместе с её правилами. */
export function fitGoal(
  goal: Goal,
  { start, end }: DateRange,
  today: ISODate,
  createId: () => string,
): Goal {
  if (goal.start === start && goal.end === end) return goal;
  const range = { start, end };
  if (goal.kind === 'savings') {
    // Более раннее начало не должно добавить забытых взносов в прошлое
    const isEarlier = start < goal.start && start < today;
    const plannedFrom = goal.plannedFrom ?? (isEarlier ? min(goal.start, today) : undefined);
    return { ...goal, ...range, ...(plannedFrom && { plannedFrom }) };
  }
  if (goal.kind === 'dates') return { ...goal, ...range };
  return { ...goal, ...range, rules: fitRules(goal.rules, goal, range, today, createId) };
}

export function saveGoal(data: AppData, goal: Goal): AppData {
  const exists = data.goals.some(({ id }) => id === goal.id);
  const goals = exists
    ? data.goals.map((item) => (item.id === goal.id ? goal : item))
    : [...data.goals, goal];
  return { ...data, goals };
}

export function removeGoal(data: AppData, goalId: string): AppData {
  return {
    ...data,
    goals: data.goals.filter((goal) => goal.id !== goalId),
    entries: data.entries.filter((entry) => entry.goalId !== goalId),
  };
}
