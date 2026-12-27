import { Link } from 'react-router';
import { getGoalColors } from '../../components/goalColors';
import { ProgressBar } from '../../components/ProgressBar';
import type { DayEntry, Goal, ISODate } from '../../domain/types';
import { getIndicators } from './goalIndicators';
import styles from './GoalTabs.module.scss';

interface GoalTabsProps {
  goals: Goal[];
  currentId: string;
  entries: DayEntry[];
  today: ISODate;
}

export function GoalTabs({ goals, currentId, entries, today }: GoalTabsProps) {
  return (
    <nav aria-label="Цели периода">
      <ul className={styles.list}>
        {goals.map((goal) => {
          const [{ label, text, value }] = getIndicators(goal, entries, today);
          return (
            <li key={goal.id}>
              <Link
                to={`/periods/${goal.periodId}/goals/${goal.id}`}
                className={styles.tab}
                style={getGoalColors(goal.color)}
                aria-current={goal.id === currentId ? 'page' : undefined}
              >
                <span className={styles.row}>
                  <strong>{goal.name}</strong>
                  <span>{value === null ? '–' : text}</span>
                </span>
                <ProgressBar
                  label={label}
                  value={value ?? 0}
                  valueText={text}
                  color="var(--goal-strong)"
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
