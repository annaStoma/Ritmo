import { getGoalColors } from '../../components/goalColors';
import type { Goal } from '../../domain/types';
import styles from './GoalMark.module.scss';

/** Название цели с квадратиком её цвета. */
export function GoalMark({ goal, isTitle = false }: { goal: Goal; isTitle?: boolean }) {
  return (
    <span className={`${styles.goal} ${isTitle ? styles.title : ''}`} style={getGoalColors(goal.color)}>
      <span className={styles.mark} aria-hidden="true" />
      <span className={styles.name} title={goal.name}>
        {goal.name}
      </span>
    </span>
  );
}
