import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { formatDate, formatRange } from '../../components/formatDate';
import { getGoalColors } from '../../components/goalColors';
import { DeleteIcon } from '../../components/icons';
import { ProgressBar } from '../../components/ProgressBar';
import { getNextDay, getTermProgress } from '../../domain/term';
import type { DayEntry, Goal, ISODate } from '../../domain/types';
import { getIndicators } from '../goal/goalIndicators';
import { PriorityBadge } from '../goal/PriorityBadge';
import { formatTime } from '../goal/scheduleText';
import { describeProgress } from '../goal/termText';
import styles from './GoalCard.module.scss';

interface GoalCardProps {
  goal: Goal;
  entries: DayEntry[];
  today: ISODate;
  onDelete: () => void;
}

/** Срок задачи и сколько от него прошло, а у дел по датам ближайший день. */
function getTermLines(goal: Goal, entries: DayEntry[], today: ISODate): string[] {
  if (goal.kind !== 'dates') {
    return [formatRange(goal), describeProgress(getTermProgress(goal, today))];
  }
  const next = getNextDay(goal, entries, today);
  if (!next) return ['Всё отмечено'];
  const time = next.planned?.time;
  const date = [formatDate(next.date, 'EEEE, d MMMM yyyy'), time && formatTime(time)]
    .filter(Boolean)
    .join(', ');
  return [date.charAt(0).toUpperCase() + date.slice(1)];
}

export function GoalCard({ goal, entries, today, onDelete }: GoalCardProps) {
  const indicators = getIndicators(goal, entries, today);
  return (
    <li className={styles.card} style={getGoalColors(goal.color)}>
      <div className={styles.heading}>
        <div className={styles.title}>
          <h3>
            <span className={styles.mark} aria-hidden="true" />
            <Link to={`/tasks/${goal.id}`} title={goal.name}>
              {goal.name}
            </Link>
          </h3>
          <PriorityBadge priority={goal.priority} />
        </div>
        <p className={styles.term}>
          {getTermLines(goal, entries, today).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
      </div>
      <div className={styles.delete}>
        <Button variant="quietDanger" aria-label={`Удалить задачу «${goal.name}»`} onClick={onDelete}>
          <DeleteIcon />
        </Button>
      </div>
      <div className={styles.indicators}>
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
      </div>
    </li>
  );
}
