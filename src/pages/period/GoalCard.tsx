import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { getGoalColors } from '../../components/goalColors';
import { DeleteIcon } from '../../components/icons';
import { ProgressBar } from '../../components/ProgressBar';
import type { DayEntry, Goal, ISODate } from '../../domain/types';
import { getIndicators } from '../goal/goalIndicators';
import { PriorityBadge } from '../goal/PriorityBadge';
import styles from './GoalCard.module.scss';

interface GoalCardProps {
  goal: Goal;
  entries: DayEntry[];
  today: ISODate;
  onDelete: () => void;
}

export function GoalCard({ goal, entries, today, onDelete }: GoalCardProps) {
  const indicators = getIndicators(goal, entries, today);
  return (
    <li className={styles.card} style={getGoalColors(goal.color)}>
      <div className={styles.heading}>
        <div className={styles.title}>
          <h3>
            <span className={styles.mark} aria-hidden="true" />
            <Link to={`/periods/${goal.periodId}/goals/${goal.id}`} title={goal.name}>
              {goal.name}
            </Link>
          </h3>
          <PriorityBadge priority={goal.priority} />
        </div>
        {goal.description && <p>{goal.description}</p>}
      </div>
      <div className={styles.delete}>
        <Button variant="quietDanger" aria-label={`Удалить цель «${goal.name}»`} onClick={onDelete}>
          <DeleteIcon />
        </Button>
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
            color={
              // Заметно темнее фона карточки в светлой теме и светлее в тёмной
              index === 0
                ? 'color-mix(in srgb, var(--goal-line) 88%, var(--color-text))'
                : 'color-mix(in srgb, var(--goal-line) 65%, var(--goal-strong))'
            }
          />
        </div>
      ))}
    </li>
  );
}
