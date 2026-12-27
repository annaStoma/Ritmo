import styles from './ActivityDots.module.scss';

/** Больше точек в узкую клетку не помещается, дальше пишем числом */
const MAX_DOTS = 5;

/** Сколько занятий в этот день: по точке на каждое. Стоит у нижнего края клетки. */
export function ActivityDots({ count }: { count: number }) {
  return (
    <span className={styles.dots} aria-hidden="true">
      {count > MAX_DOTS ? count : Array.from({ length: count }, (_, index) => <i key={index} />)}
    </span>
  );
}
