import type { Day } from './days';
import type { ISODate, Quality, SavingsGoal } from './types';

export const QUALITY_WEIGHTS: Record<Quality | 'missed', number> = {
  good: 1,
  fine: 0.8,
  medium: 0.6,
  bad: 0.3,
  missed: 0,
};

/** Доли от 0 до 1 без округления. null, если ни одно занятие ещё не прошло. */
export interface ScheduleMetrics {
  /** Прошедшие занятия, в том числе не отмеченные. Сегодняшнее входит, когда его отметили */
  counted: number;
  done: number;
  regularity: number | null;
  progress: number | null;
  forecast: number | null;
  /** Все запланированные занятия, кроме дней «Не учитывать» */
  totalPlanned: number;
  unmarked: number;
  /** Дни расписания с отметкой «Не учитывать», прошедшие и будущие */
  excused: number;
}

export interface SavingsMetrics {
  saved: number;
  remaining: number;
  contributionsDone: number;
  /** Сколько взносов запланировано по сегодняшний день включительно */
  contributionsPlanned: number;
  forecast: number;
}

const isDone = (day: Day) => day.entry?.status === 'done';
const isAhead = (day: Day) => day.state === 'planned';
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function getPlannedDays(days: Day[]): Day[] {
  return days.filter((day) => day.planned && day.state !== 'excused');
}

function getWeight({ entry }: Day): number {
  return entry?.status === 'done' ? QUALITY_WEIGHTS[entry.quality ?? 'good'] : QUALITY_WEIGHTS.missed;
}

export function getScheduleMetrics(days: Day[]): ScheduleMetrics {
  const planned = getPlannedDays(days);
  const counted = planned.filter((day) => !isAhead(day));
  const done = counted.filter(isDone).length;
  const ahead = planned.filter(isAhead).length;
  const regularity = counted.length ? done / counted.length : null;

  return {
    counted: counted.length,
    done,
    regularity,
    progress: counted.length ? sum(counted.map(getWeight)) / counted.length : null,
    forecast: regularity === null ? null : done + regularity * ahead,
    totalPlanned: planned.length,
    unmarked: planned.filter((day) => day.state === 'unmarked').length,
    excused: days.filter((day) => day.planned && day.state === 'excused').length,
  };
}

export function getSavingsMetrics(goal: SavingsGoal, days: Day[], today: ISODate): SavingsMetrics {
  const planned = getPlannedDays(days);
  const saved = sum(days.filter(isDone).map((day) => day.entry?.amount ?? goal.monthlyAmount));

  return {
    saved,
    remaining: Math.max(0, goal.targetAmount - saved),
    contributionsDone: planned.filter(isDone).length,
    contributionsPlanned: planned.filter((day) => day.date <= today).length,
    forecast: saved + planned.filter(isAhead).length * goal.monthlyAmount,
  };
}
