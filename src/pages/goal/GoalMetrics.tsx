import { formatDate } from '../../components/formatDate';
import { formatMoney, formatPercent } from '../../components/formatNumber';
import { plural } from '../../components/plural';
import type { Day } from '../../domain/days';
import { getSavingsMetrics, getScheduleMetrics } from '../../domain/metrics';
import type { Goal, ISODate, SavingsGoal } from '../../domain/types';
import { NO_DATA } from './goalIndicators';
import styles from './GoalMetrics.module.scss';
import { formatDuration } from './scheduleText';

interface Metric {
  label: string;
  /** null, пока считать не из чего */
  value: string | null;
  note?: string;
}

const outOf = (count: number) => `из ${plural(count, 'занятия', 'занятий', 'занятий')}`;

function getScheduleList(days: Day[]): Metric[] {
  const metrics = getScheduleMetrics(days);
  const { regularity, progress, forecast, counted, done, unmarked } = metrics;
  return [
    {
      label: 'Регулярность',
      value: regularity === null ? null : formatPercent(regularity),
      note: `${done} ${outOf(counted)}`,
    },
    {
      label: 'Прогресс',
      value: progress === null ? null : formatPercent(progress),
      note: 'с учётом оценок',
    },
    {
      label: 'Время',
      value: counted === 0 && metrics.minutes === 0 ? null : formatDuration(metrics.minutes),
      note: `из ${formatDuration(metrics.plannedMinutes)} по плану`,
    },
    {
      label: 'Прогноз',
      value: forecast === null ? null : String(Math.round(forecast)),
      note: outOf(metrics.totalPlanned),
    },
    ...(unmarked > 0
      ? [{ label: 'Не отмечено', value: String(unmarked), note: 'не входит в расчёт' }]
      : []),
  ];
}

function getSavingsList(goal: SavingsGoal, days: Day[], today: ISODate): Metric[] {
  const metrics = getSavingsMetrics(goal, days, today);
  const money = (value: number) => formatMoney(value, goal.currency);
  return [
    {
      label: 'Накоплено',
      value: money(metrics.saved),
      note: `${formatPercent(metrics.saved / goal.targetAmount)} от цели`,
    },
    { label: 'Осталось', value: money(metrics.remaining), note: `из ${money(goal.targetAmount)}` },
    {
      label: 'Взносы',
      value:
        metrics.contributionsPlanned === 0
          ? null
          : `${metrics.contributionsDone} из ${metrics.contributionsPlanned}`,
      note: 'по плану на сегодня',
    },
    { label: 'Прогноз', value: money(metrics.forecast), note: `к ${formatDate(goal.end)}` },
  ];
}

interface GoalMetricsProps {
  goal: Goal;
  days: Day[];
  today: ISODate;
}

export function GoalMetrics({ goal, days, today }: GoalMetricsProps) {
  const metrics = goal.kind === 'savings' ? getSavingsList(goal, days, today) : getScheduleList(days);
  return (
    <dl className={styles.metrics} aria-label="Показатели">
      {metrics.map(({ label, value, note }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className={value === null ? styles.noData : styles.value}>{value ?? NO_DATA}</dd>
          {value !== null && <dd className={styles.note}>{note}</dd>}
        </div>
      ))}
    </dl>
  );
}
