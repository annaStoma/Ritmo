import { getGoalDays, type Day } from './days';
import { findActiveRule } from './plan';
import type { DayEntry, Goal, ISODate } from './types';

/** Занятие или взнос вместе с целью. */
export interface Session {
  goal: Goal;
  day: Day;
  /** null у взносов и занятий вне плана */
  time: string | null;
}

// Взносы без времени идут после занятий
const getOrder = ({ time }: Session) => time ?? '99:99';

/** У перенесённого дня плана уже нет, поэтому показываем время, на которое занятие стояло. */
function getTime(goal: Goal, { date, planned, entry }: Day, entries: DayEntry[]): string | null {
  if (goal.kind === 'savings') return null;
  if (entry?.status !== 'moved') return planned?.time ?? null;
  const incoming = entries.find((item) => item.goalId === goal.id && item.movedTo?.date === date);
  return incoming?.movedTo?.time ?? findActiveRule(goal.rules, date)?.time ?? null;
}

/** Сегодняшние занятия всех целей и прошедшие без отметки, недавние сверху. */
export function getSessions(
  goals: Goal[],
  entries: DayEntry[],
  today: ISODate,
): { today: Session[]; unmarked: Session[] } {
  const sessions = goals.flatMap((goal) =>
    getGoalDays(goal, entries, today).map((day) => ({
      goal,
      day,
      time: getTime(goal, day, entries),
    })),
  );
  return {
    today: sessions
      .filter(({ day }) => day.isToday && day.state !== 'none')
      .sort((a, b) => getOrder(a).localeCompare(getOrder(b))),
    unmarked: sessions
      .filter(({ day }) => day.state === 'unmarked')
      .sort((a, b) => b.day.date.localeCompare(a.day.date) || getOrder(b).localeCompare(getOrder(a))),
  };
}
