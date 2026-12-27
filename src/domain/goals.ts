import { isInRange, isRangeInside, shiftDate, type DateRange } from './dates';
import { validatePeriodDates, type PeriodDatesError } from './periods';
import type { AppData, DayEntry, Goal, ISODate, ScheduleRule } from './types';

export type GoalDatesError = PeriodDatesError | 'outsidePeriod';

export function validateGoalDates(range: DateRange, period: DateRange): GoalDatesError | null {
  return validatePeriodDates(range) ?? (isRangeInside(range, period) ? null : 'outsidePeriod');
}

/** Отметки, которые останутся за новыми датами цели, в том числе из-за переноса на такой день. */
export function getEntriesOutside(
  entries: DayEntry[],
  goalId: string,
  range: DateRange,
): DayEntry[] {
  return entries.filter(
    (entry) =>
      entry.goalId === goalId &&
      (!isInRange(entry.date, range) ||
        (entry.status === 'moved' && entry.movedTo && !isInRange(entry.movedTo.date, range))),
  );
}

const max = (a: ISODate, b: ISODate) => (a > b ? a : b);
const min = (a: ISODate, b: ISODate) => (a < b ? a : b);

/**
 * Подгоняет правила под новые даты цели: обрезает лишнее, а основное расписание,
 * которое доходило до края цели, продлевает. В прошедших днях новых занятий не появляется.
 */
export function fitRules(
  rules: ScheduleRule[],
  previous: DateRange,
  next: DateRange,
  today: ISODate,
  newId: string,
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
        else fitted.push({ ...rule, id: newId, from: today, to: next.end });
      }
    }
    return fitted
      .map((item) => ({ ...item, from: max(item.from, next.start), to: min(item.to, next.end) }))
      .filter((item) => item.from <= item.to);
  });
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
