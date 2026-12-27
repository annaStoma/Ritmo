import type { Priority } from '../../domain/types';
import { PRIORITY_NAMES } from './priorities';
import styles from './PriorityBadge.module.scss';

/** Метка важности. У целей, созданных раньше, важности может не быть. */
export function PriorityBadge({ priority }: { priority: Priority | undefined }) {
  if (!priority) return null;
  return (
    <span className={`${styles.badge} ${styles[priority]}`}>
      <span className={styles.prefix}>Важность: </span>
      {PRIORITY_NAMES[priority]}
    </span>
  );
}
