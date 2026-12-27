import { Link } from 'react-router';
import { formatMoney, formatPercent } from '../../components/formatNumber';
import { ProgressBar } from '../../components/ProgressBar';
import { getGoalDays } from '../../domain/days';
import { getSavingsMetrics, getScheduleMetrics } from '../../domain/metrics';
import type { DayEntry, Goal, ISODate } from '../../domain/types';
import styles from './GoalCard.module.scss';

interface Indicator {
  label: string;
  text: string;
  /** null, пока считать не из чего */
  value: number | null;
}

const NO_DATA = 'Пока нет данных';

function getIndicators(goal: Goal, entries: DayEntry[], today: ISODate): [Indicator, Indicator] {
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

interface GoalCardProps {
  goal: Goal;
  entries: DayEntry[];
  today: ISODate;
}

export function GoalCard({ goal, entries, today }: GoalCardProps) {
  const indicators = getIndicators(goal, entries, today);
  return (
    <li className={styles.card}>
      <div className={styles.heading}>
        <h3>
          <span
            className={styles.mark}
            style={{ background: `var(--goal-${goal.color}-strong)` }}
            aria-hidden="true"
          />
          <Link to={`/periods/${goal.periodId}/goals/${goal.id}`}>{goal.name}</Link>
        </h3>
        <p>{goal.title}</p>
      </div>
      {indicators.map(({ label, text, value }, index) => (
        <div key={label} className={styles.indicator}>
          <div className={styles.row}>
            <span>{label}</span>
            <strong>{text}</strong>
          </div>
          <ProgressBar
            label={label}
            value={value ?? 0}
            valueText={text}
            color={`var(--goal-${goal.color}-${index === 0 ? 'strong' : 'medium'})`}
          />
        </div>
      ))}
    </li>
  );
}
