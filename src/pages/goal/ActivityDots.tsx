import type { Mark } from '../../domain/types';
import styles from './ActivityDots.module.scss';

/** Больше точек в узкую клетку не помещается, дальше пишем числом */
const MAX_DOTS = 5;

const getClassName = (mark: Mark | null) =>
  mark === null ? styles.unmarked : mark === 'missed' ? styles.missed : styles.done;

/** Занятия дня у нижнего края клетки: сделано, пропущено или без отметки. */
export function ActivityDots({ marks }: { marks: (Mark | null)[] }) {
  return (
    <span className={styles.dots} aria-hidden="true">
      {marks.length > MAX_DOTS
        ? marks.length
        : marks.map((mark, index) => <i key={index} className={getClassName(mark)} />)}
    </span>
  );
}
