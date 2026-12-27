import { isCounted, type Day } from './days';
import type { Quality, SavingsGoal } from './types';

export const QUALITY_WEIGHTS: Record<Quality | 'missed', number> = {
  good: 1,
  fine: 0.8,
  medium: 0.6,
  bad: 0.3,
  missed: 0,
};

/** Доли от 0 до 1 без округления. */
export interface ScheduleMetrics {
  /** Прошедшие занятия, в том числе не отмеченные. Сегодняшнее входит, когда его отметили */
  counted: number;
  done: number;
  /** Занятия, которые ещё впереди, вместе с неотмеченным сегодняшним */
  ahead: number;
  /** null, если ни одно занятие ещё не прошло */
  regularity: number | null;
  /** За весь срок с учётом оценок. null, если занятий нет вообще */
  progress: number | null;
  /** null, если ни одно занятие ещё не прошло */
  forecast: number | null;
  /** Все занятия срока: по плану, кроме «Не учитывать», и сделанные сверх него */
  totalPlanned: number;
  unmarked: number;
  /** Дни расписания с отметкой «Не учитывать», прошедшие и будущие */
  excused: number;
  /** Все дни по расписанию вместе с «Не учитывать», но без сделанных сверх него */
  scheduled: number;
}

export interface SavingsMetrics {
  saved: number;
  remaining: number;
  contributionsDone: number;
  /** Сколько взносов нужно на всю сумму: сделанные и ещё столько, чтобы закрыть остаток */
  contributionsNeeded: number;
}

const isDone = (day: Day) => day.entry?.status === 'done';
const isAhead = (day: Day) => day.state === 'planned';
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function getWeight({ entry }: Day): number {
  return entry?.status === 'done' ? QUALITY_WEIGHTS[entry.quality ?? 'good'] : QUALITY_WEIGHTS.missed;
}

/**
 * Доля сделанного за весь срок. Занятие сверх плана входит в неё, только если повышает:
 * лишняя тренировка с низкой оценкой не должна опускать прогресс.
 */
function getProgress(days: Day[]): number | null {
  const planned = days.filter((day) => day.planned);
  const extra = days.filter((day) => !day.planned).map(getWeight);
  let total = sum(planned.map(getWeight));
  let count = planned.length;
  for (const weight of extra.sort((a, b) => b - a)) {
    if (count > 0 && weight <= total / count) break;
    total += weight;
    count += 1;
  }
  return count > 0 ? total / count : null;
}

export function getScheduleMetrics(days: Day[]): ScheduleMetrics {
  const planned = days.filter(isCounted);
  const counted = planned.filter((day) => !isAhead(day));
  const done = counted.filter(isDone).length;
  const ahead = planned.filter(isAhead).length;
  const regularity = counted.length ? done / counted.length : null;

  return {
    counted: counted.length,
    done,
    ahead,
    regularity,
    progress: getProgress(planned),
    forecast: regularity === null ? null : done + regularity * ahead,
    totalPlanned: planned.length,
    unmarked: planned.filter((day) => day.state === 'unmarked').length,
    excused: days.filter((day) => day.planned && day.state === 'excused').length,
    scheduled: days.filter((day) => day.planned).length,
  };
}

export function getSavingsMetrics(goal: SavingsGoal, days: Day[]): SavingsMetrics {
  const contributions = days.filter(isDone);
  const saved = sum(contributions.map((day) => day.entry?.amount ?? goal.monthlyAmount));
  const remaining = Math.max(0, goal.targetAmount - saved);
  // Округляем до миллионных, чтобы погрешность дробных сумм не добавила лишний взнос
  const left = Math.ceil(Number((remaining / goal.monthlyAmount).toFixed(6)));

  return {
    saved,
    remaining,
    contributionsDone: contributions.length,
    contributionsNeeded: contributions.length + left,
  };
}
