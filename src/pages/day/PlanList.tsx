import type { DayActivity } from '../../domain/days';
import { STATE_NAMES } from '../goal/dayText';
import { formatTime } from '../goal/scheduleText';
import styles from './PlanList.module.scss';

interface PlanListProps {
  items: DayActivity[];
  /** Показать у каждого занятия его отметку */
  hasMarks?: boolean;
}

/** Занятия дня: у каждого время плашкой, название и, если нужно, отметка. */
export function PlanList({ items, hasMarks = false }: PlanListProps) {
  const timed = items.flatMap(({ time, ...item }) => (time === null ? [] : [{ ...item, time }]));
  if (timed.length === 0) return null;
  return (
    <div className={styles.list} role="list">
      {timed.map(({ name, time, mark }, index) => (
        <div key={index} className={styles.item} role="listitem">
          <span className={styles.time}>{formatTime(time)}</span>
          {(name || timed.length > 1) && <strong>{name ?? 'Без названия'}</strong>}
          {hasMarks && mark && <span className={styles.mark}>{STATE_NAMES[mark]}</span>}
        </div>
      ))}
    </div>
  );
}
