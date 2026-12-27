import { getGoalDays, isPartlyMarked, type Day, type DayState } from './days';
import { ALL_DAY } from './rules';
import type { DayEntry, Goal, ISODate, Period } from './types';

/** Занятие или взнос вместе с целью. */
export interface Session {
  goal: Goal;
  day: Day;
  /** null у взносов и занятий вне плана */
  time: string | null;
  /** Название занятия, если его дали. Когда отмечена часть занятий дня, только остальные */
  name?: string | undefined;
}

// Сначала дела на весь день, потом по времени, взносы последними
const getOrder = ({ time }: Session) => (time === ALL_DAY ? '' : (time ?? '99:99'));

/** Перенесённый день и день «Не учитывать» выглядят так же, как день без плана */
const NO_PLAN: DayState[] = ['none', 'moved', 'excused'];

function getName(day: Day): string | undefined {
  if (!isPartlyMarked(day)) return day.planned?.name;
  const names = day.activities.flatMap(({ name, mark }) => (mark === null && name ? [name] : []));
  return [...new Set(names)].join(' + ') || undefined;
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
      time: day.planned?.time ?? null,
      name: getName(day),
    })),
  );
  return {
    today: sessions
      .filter(({ day }) => day.isToday && !NO_PLAN.includes(day.state))
      .sort((a, b) => getOrder(a).localeCompare(getOrder(b))),
    unmarked: sessions
      .filter(({ day }) => day.state === 'unmarked')
      .sort((a, b) => b.day.date.localeCompare(a.day.date) || getOrder(b).localeCompare(getOrder(a))),
  };
}

export interface UnmarkedGroup {
  period: Period;
  /** Цели, у которых есть неотмеченные дни */
  goals: Goal[];
  count: number;
}

/** Прошедшие дни без отметки по срокам. Сроков, где отмечено всё, в списке нет. */
export function countUnmarked(
  periods: Period[],
  goals: Goal[],
  entries: DayEntry[],
  today: ISODate,
): UnmarkedGroup[] {
  return periods.flatMap((period) => {
    const periodGoals = goals.filter((goal) => goal.periodId === period.id);
    const { unmarked } = getSessions(periodGoals, entries, today);
    if (unmarked.length === 0) return [];
    const ids = new Set(unmarked.map(({ goal }) => goal.id));
    return [
      { period, goals: periodGoals.filter((goal) => ids.has(goal.id)), count: unmarked.length },
    ];
  });
}
