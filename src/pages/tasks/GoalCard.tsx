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

interface Fact {
  label: string;
  text: string;
}

/** Срок задачи и сколько от него прошло, а у дел по датам ближайший день. */
function getTermFacts(goal: Goal, entries: DayEntry[], today: ISODate): Fact[] {
  if (goal.kind !== 'dates') {
    return [
      { label: 'Срок', text: formatRange(goal) },
      describeProgress(getTermProgress(goal, today)),
    ];
  }
  const next = getNextDay(goal, entries, today);
  if (!next) return [];
  const time = next.planned?.time;
  const text = [formatDate(next.date, 'd MMMM yyyy'), time && formatTime(time)]
    .filter(Boolean)
    .join(', ');
  return [{ label: 'Ближайшая дата', text }];
}

export function GoalCard({ goal, entries, today, onDelete }: GoalCardProps) {
  const indicators = getIndicators(goal, entries, today);
  // Полоска одна, у главного показателя: он всегда последний
  const main = indicators.at(-1);
  const facts: Fact[] = [...getTermFacts(goal, entries, today), ...indicators];
  return (
    <li className={styles.card} style={getGoalColors(goal.color)}>
      <div className={styles.title}>
        <h3>
          <span className={styles.mark} aria-hidden="true" />
          <Link to={`/tasks/${goal.id}`} title={goal.name}>
            {goal.name}
          </Link>
        </h3>
        <PriorityBadge priority={goal.priority} />
      </div>
      <div className={styles.delete}>
        <Button variant="quietDanger" aria-label={`Удалить задачу «${goal.name}»`} onClick={onDelete}>
          <DeleteIcon />
        </Button>
      </div>
      <dl className={styles.facts}>
        {facts.map(({ label, text }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
      {main && (
        <ProgressBar
          label={main.label}
          value={main.value ?? 0}
          valueText={main.text}
          // Заметно темнее фона карточки в светлой теме и светлее в тёмной
          color="color-mix(in srgb, var(--goal-line) 88%, var(--color-text))"
        />
      )}
    </li>
  );
}
