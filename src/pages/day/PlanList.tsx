import type { DayActivity } from '../../domain/days';
import { formatTime } from '../goal/scheduleText';
import styles from './PlanList.module.scss';

interface PlanListProps {
  items: DayActivity[];
}

/** Занятия дня: у каждого время плашкой и название. */
export function PlanList({ items }: PlanListProps) {
  const timed = items.flatMap(({ time, ...item }) => (time === null ? [] : [{ ...item, time }]));
  if (timed.length === 0) return null;
  return (
    <div className={styles.list} role="list">
      {timed.map(({ name, time }, index) => (
        <div key={index} className={styles.item} role="listitem">
          <span className={styles.time}>{formatTime(time)}</span>
          {(name || timed.length > 1) && <strong>{name ?? 'Без названия'}</strong>}
        </div>
      ))}
    </div>
  );
}
