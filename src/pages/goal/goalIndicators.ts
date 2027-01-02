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

/** Главные показатели для карточек: у расписания доли, у накоплений взносы и сумма. */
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
  const { done, totalPlanned, progress } = getScheduleMetrics(days);
  const total = {
    label: 'Сделано',
    text: totalPlanned === 0 ? NO_DATA : `${done} из ${totalPlanned}`,
    value: totalPlanned === 0 ? null : done / totalPlanned,
  };
  if (goal.kind === 'dates') return [total];
  return [
    total,
    {
      label: 'Прогресс',
      text: progress === null ? NO_DATA : formatPercent(progress),
      value: progress,
    },
  ];
}
