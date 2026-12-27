import { Link } from 'react-router';
import { getGoalColors } from '../../components/goalColors';
import { ProgressBar } from '../../components/ProgressBar';
import type { DayEntry, Goal, ISODate } from '../../domain/types';
import { getIndicators } from '../goal/goalIndicators';
import styles from './GoalCard.module.scss';

interface GoalCardProps {
  goal: Goal;
  entries: DayEntry[];
  today: ISODate;
}

export function GoalCard({ goal, entries, today }: GoalCardProps) {
  const indicators = getIndicators(goal, entries, today);
  return (
    <li className={styles.card} style={getGoalColors(goal.color)}>
      <div className={styles.heading}>
        <h3>
          <span className={styles.mark} aria-hidden="true" />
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
            color={index === 0 ? 'var(--goal-strong)' : 'var(--goal-medium)'}
          />
        </div>
      ))}
    </li>
  );
}
