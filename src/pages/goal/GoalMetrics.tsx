import { formatDate } from '../../components/formatDate';
import { formatMoney, formatPercent } from '../../components/formatNumber';
import { plural } from '../../components/plural';
import { ProgressBar } from '../../components/ProgressBar';
import type { Day } from '../../domain/days';
import { getActivityMetrics, getSavingsMetrics, getScheduleMetrics } from '../../domain/metrics';
import type { Goal, ISODate, SavingsGoal } from '../../domain/types';
import { NO_DATA } from './goalIndicators';
import styles from './GoalMetrics.module.scss';
import { getProgressColor } from './progressColor';
import { getGoalSummary, MIN_FOR_PACE } from './summaryText';

interface Metric {
  label: string;
  /** null, пока считать не из чего */
  value: string | null;
  note?: string;
  /** Вместо «Пока нет данных» */
  noData?: string;
}

interface Summary {
  /** За весь срок цели */
  total: { label: string; text: string; value: number };
  metrics: Metric[];
}

function getScheduleSummary(days: Day[]): Summary {
  const { progress, forecast, ahead, done, counted, unmarked, excused, scheduled, totalPlanned } =
    getScheduleMetrics(days);
  // Когда в дне бывает несколько занятий, счёт дней сбивал бы с толку
  const isCombined = days.some((day) => day.activities.length > 1);
  const outOf = (count: number) =>
    `из ${isCombined ? plural(count, 'занятия', 'занятий', 'занятий') : plural(count, 'дня', 'дней', 'дней')}`;
  return {
    total: {
      label: 'Сделано за весь срок',
      text: `${done} ${outOf(totalPlanned)}`,
      value: totalPlanned === 0 ? 0 : done / totalPlanned,
    },
    metrics: [
      {
        label: 'Прогресс',
        value: progress === null ? null : formatPercent(progress),
        note: 'за весь срок, с учётом оценок',
      },
      {
        label: 'Осталось',
        value: isCombined
          ? plural(ahead, 'занятие', 'занятия', 'занятий')
          : plural(ahead, 'день', 'дня', 'дней'),
        note: 'впереди до конца срока',
      },
      {
        label: 'Прогноз',
        value:
          forecast === null || (counted < MIN_FOR_PACE && ahead > 0)
            ? null
            : String(Math.round(forecast)),
        noData: `Появится после ${MIN_FOR_PACE} занятий`,
        note: `${outOf(totalPlanned)} к концу срока, если продолжать так же`,
      },
      ...(unmarked > 0
        ? [{ label: 'Не отмечено', value: String(unmarked), note: 'считаем несделанными' }]
        : []),
      ...(excused > 0
        ? [
            {
              label: 'Не учитываем',
              value: String(excused),
              note: `${outOf(scheduled)} по расписанию`,
            },
          ]
        : []),
    ],
  };
}

function getDatesSummary(days: Day[]): Summary {
  const { done, totalPlanned, unmarked } = getScheduleMetrics(days);
  const next = days.find(({ state }) => state === 'planned');
  return {
    total: {
      label: 'Сделано',
      text: `${done} из ${totalPlanned}`,
      value: totalPlanned === 0 ? 0 : done / totalPlanned,
    },
    metrics: [
      {
        label: 'Следующая дата',
        value: next ? formatDate(next.date, 'd MMMM') : null,
        noData: 'Больше дат нет',
      },
      ...(unmarked > 0 ? [{ label: 'Не отмечено', value: String(unmarked) }] : []),
    ],
  };
}

function getSummary(goal: Goal, days: Day[]): Summary {
  if (goal.kind === 'savings') return getSavingsSummary(goal, days);
  return goal.kind === 'dates' ? getDatesSummary(days) : getScheduleSummary(days);
}

function getSavingsSummary(goal: SavingsGoal, days: Day[]): Summary {
  const metrics = getSavingsMetrics(goal, days);
  const money = (value: number) => formatMoney(value, goal.currency);
  const share = metrics.saved / goal.targetAmount;
  return {
    total: {
      label: 'Накоплено',
      text: `${money(metrics.saved)} из ${money(goal.targetAmount)}`,
      value: share,
    },
    metrics: [
      { label: 'Прогресс', value: formatPercent(share), note: 'от суммы задачи' },
      { label: 'Осталось', value: money(metrics.remaining) },
      {
        label: 'Взносы',
        value: `${metrics.contributionsDone} из ${metrics.contributionsNeeded}`,
        note: `по ${money(goal.monthlyAmount)} до полной суммы`,
      },
    ],
  };
}

interface GoalMetricsProps {
  goal: Goal;
  days: Day[];
  today: ISODate;
}

export function GoalMetrics({ goal, days, today }: GoalMetricsProps) {
  const { total, metrics } = getSummary(goal, days);
  const activities = goal.kind === 'schedule' ? getActivityMetrics(days) : [];
  const summary = getGoalSummary(goal, days, today);
  return (
    <section className={styles.card} aria-label="Показатели">
      {summary && (
        <div className={styles.summary}>
          <h2>{summary.title}</h2>
          {summary.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      )}
      <div className={styles.total}>
        <p>
          <span>{total.label}</span> <strong>{total.text}</strong>
        </p>
        <ProgressBar
          label={total.label}
          value={total.value}
          valueText={total.text}
          color={getProgressColor(total.value)}
        />
      </div>
      <dl className={styles.metrics}>
        {metrics.map(({ label, value, note, noData = NO_DATA }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={value === null ? styles.noData : styles.value}>{value ?? noData}</dd>
            {value !== null && note && <dd className={styles.note}>{note}</dd>}
          </div>
        ))}
      </dl>
      {activities.length > 0 && (
        <div className={styles.activities}>
          <h2>По занятиям</h2>
          <ul>
            {activities.map(({ name = 'Без названия', done, total: count, progress }) => {
              const share = formatPercent(progress);
              return (
                <li key={name}>
                  <h3>{name}</h3>
                  <p>
                    <span>
                      Сделано {done} из {count}
                    </span>{' '}
                    <span>Прогресс {share}</span>
                  </p>
                  <ProgressBar
                    label={name}
                    value={progress}
                    valueText={`${done} из ${count}, прогресс ${share}`}
                    color={getProgressColor(progress)}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
