import { getGoalColors } from '../../components/goalColors';
import type { Goal } from '../../domain/types';
import styles from './GoalMark.module.scss';

/** Название цели с квадратиком её цвета. */
export function GoalMark({ goal }: { goal: Goal }) {
  return (
    <span className={styles.goal} style={getGoalColors(goal.color)}>
      <span className={styles.mark} aria-hidden="true" />
      {goal.name}
    </span>
  );
}
