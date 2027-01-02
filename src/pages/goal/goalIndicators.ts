import { formatMoney, formatPercent } from '../../components/formatNumber';
import { getGoalDays } from '../../domain/days';
import { getSavingsMetrics, getScheduleMetrics } from '../../domain/metrics';
import type { DayEntry, Goal, ISODate } from '../../domain/types';

export const NO_DATA = 'Пока нет данных';

export interface Indicator {
  label: string;
  text: string;
  /** null, пока считать не из чего */
  value: number | null;
}

/** Главные показатели для карточек: сколько сделано, а у накоплений взносы и сумма. */
export function getIndicators(
  goal: Goal,
  entries: DayEntry[],
  today: ISODate,
): Indicator[] {
  const days = getGoalDays(goal, entries, today);
  if (goal.kind === 'savings') {
    const { saved, contributionsDone, contributionsNeeded } = getSavingsMetrics(goal, days);
    return [
      {
        label: 'Взносы',
        text: `${contributionsDone} из ${contributionsNeeded}`,
        value: contributionsDone / contributionsNeeded,
      },
      {
        label: 'Накоплено',
        text: `${formatMoney(saved, goal.currency)} из ${formatMoney(goal.targetAmount, goal.currency)}`,
        value: saved / goal.targetAmount,
      },
    ];
  }
  // Процент от числа занятий. Прогресс с учётом оценок есть на странице задачи
  const { done, totalPlanned } = getScheduleMetrics(days);
  const share = totalPlanned === 0 ? null : done / totalPlanned;
  const count = `${done} из ${totalPlanned}`;
  // Дел по датам обычно одно или два, процент там ни к чему
  const text = goal.kind === 'dates' || share === null ? count : `${count} (${formatPercent(share)})`;
  return [{ label: 'Сделано', text: share === null ? NO_DATA : text, value: share }];
}
