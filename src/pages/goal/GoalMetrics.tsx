import { formatDate } from '../../components/formatDate';
import { formatMoney, formatPercent } from '../../components/formatNumber';
import { plural } from '../../components/plural';
import { ProgressBar } from '../../components/ProgressBar';
import type { Day } from '../../domain/days';
import { getSavingsMetrics, getScheduleMetrics } from '../../domain/metrics';
import type { Goal, ISODate, SavingsGoal } from '../../domain/types';
import { NO_DATA } from './goalIndicators';
import styles from './GoalMetrics.module.scss';

interface Metric {
  label: string;
  /** null, пока считать не из чего */
  value: string | null;
  note?: string;
}

const outOf = (count: number) => `из ${plural(count, 'дня', 'дней', 'дней')}`;

interface Summary {
  /** За весь срок цели */
  total: { label: string; text: string; value: number };
  metrics: Metric[];
}

function getScheduleSummary(days: Day[]): Summary {
  const { regularity, progress, forecast, counted, done, unmarked, excused, totalPlanned } =
    getScheduleMetrics(days);
  return {
    total: {
      label: 'Сделано за весь срок',
      text: `${done} ${outOf(totalPlanned)}`,
      value: totalPlanned === 0 ? 0 : done / totalPlanned,
    },
    metrics: [
      {
        label: 'Сделано на сегодня',
        value: regularity === null ? null : `${done} из ${counted}`,
        note: 'из дней, которые уже прошли',
      },
      {
        label: 'Прогресс',
        value: progress === null ? null : formatPercent(progress),
        note: 'с учётом оценок',
      },
      {
        label: 'Прогноз',
        value: forecast === null ? null : String(Math.round(forecast)),
        note: `${outOf(totalPlanned)} к концу срока`,
      },
      ...(unmarked > 0
        ? [{ label: 'Не отмечено', value: String(unmarked), note: 'считаем несделанными' }]
        : []),
      ...(excused > 0
        ? [
            {
              label: 'Не учитываем',
              value: String(excused),
              note: `${outOf(totalPlanned + excused)} по расписанию`,
            },
          ]
        : []),
    ],
  };
}

function getSavingsSummary(goal: SavingsGoal, days: Day[], today: ISODate): Summary {
  const metrics = getSavingsMetrics(goal, days, today);
  const money = (value: number) => formatMoney(value, goal.currency);
  const share = metrics.saved / goal.targetAmount;
  return {
    total: {
      label: 'Накоплено',
      text: `${money(metrics.saved)} из ${money(goal.targetAmount)}`,
      value: share,
    },
    metrics: [
      { label: 'Прогресс', value: formatPercent(share), note: 'от суммы цели' },
      { label: 'Осталось', value: money(metrics.remaining) },
      {
        label: 'Взносы',
        value:
          metrics.contributionsPlanned === 0
            ? null
            : `${metrics.contributionsDone} из ${metrics.contributionsPlanned}`,
        note: 'по плану на сегодня',
      },
      { label: 'Прогноз', value: money(metrics.forecast), note: `к ${formatDate(goal.end)}` },
    ],
  };
}

interface GoalMetricsProps {
  goal: Goal;
  days: Day[];
  today: ISODate;
}

export function GoalMetrics({ goal, days, today }: GoalMetricsProps) {
  const { total, metrics } =
    goal.kind === 'savings' ? getSavingsSummary(goal, days, today) : getScheduleSummary(days);
  return (
    <section className={styles.card} aria-label="Показатели">
      <div className={styles.total}>
        <p>
          <span>{total.label}</span> <strong>{total.text}</strong>
        </p>
        <ProgressBar
          label={total.label}
          value={total.value}
          valueText={total.text}
          color="var(--goal-strong)"
        />
      </div>
      <dl className={styles.metrics}>
        {metrics.map(({ label, value, note }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={value === null ? styles.noData : styles.value}>{value ?? NO_DATA}</dd>
            {value !== null && note && <dd className={styles.note}>{note}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}
