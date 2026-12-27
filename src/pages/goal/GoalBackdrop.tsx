import { createPortal } from 'react-dom';
import { getGoalColors } from '../../components/goalColors';
import type { GoalColor } from '../../domain/types';
import styles from './GoalBackdrop.module.scss';

/** Лёгкий фон цвета цели от шапки вниз. Лежит вне страницы, чтобы занять всю ширину окна. */
export function GoalBackdrop({ color }: { color: GoalColor }) {
  return createPortal(
    <div className={styles.backdrop} style={getGoalColors(color)} aria-hidden="true" />,
    document.body,
  );
}
