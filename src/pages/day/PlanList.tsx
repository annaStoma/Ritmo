import type { PlannedItem } from '../../domain/plan';
import { formatTime } from '../goal/scheduleText';
import styles from './PlanList.module.scss';

/** Занятия дня: у каждого время плашкой и название. */
export function PlanList({ planned }: { planned: PlannedItem }) {
  const { name, time, activities } = planned;
  const items = activities ?? (time === null ? [] : [{ name, time }]);
  if (items.length === 0) return null;
  return (
    <div className={styles.list} role="list">
      {items.map((item, index) => (
        <div key={index} className={styles.item} role="listitem">
          <span className={styles.time}>{formatTime(item.time)}</span>
          {(item.name || items.length > 1) && <strong>{item.name ?? 'Без названия'}</strong>}
        </div>
      ))}
    </div>
  );
}
