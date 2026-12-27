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

/** Два главных показателя для карточек: у расписания доли, у накоплений взносы и сумма. */
export function getIndicators(
  goal: Goal,
  entries: DayEntry[],
  today: ISODate,
): [Indicator, Indicator] {
  const days = getGoalDays(goal, entries, today);
  if (goal.kind === 'savings') {
    const { saved, contributionsDone, contributionsPlanned } = getSavingsMetrics(goal, days, today);
    const hasPlanned = contributionsPlanned > 0;
    return [
      {
        label: 'Взносы',
        text: hasPlanned ? `${contributionsDone} из ${contributionsPlanned}` : NO_DATA,
        value: hasPlanned ? contributionsDone / contributionsPlanned : null,
      },
      {
        label: 'Накоплено',
        text: `${formatMoney(saved, goal.currency)} из ${formatMoney(goal.targetAmount, goal.currency)}`,
        value: saved / goal.targetAmount,
      },
    ];
  }
  const { regularity, progress } = getScheduleMetrics(days);
  const format = (value: number | null) => (value === null ? NO_DATA : formatPercent(value));
  return [
    { label: 'Регулярность', text: format(regularity), value: regularity },
    { label: 'Прогресс', text: format(progress), value: progress },
  ];
}
