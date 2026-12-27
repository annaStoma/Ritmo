import type { DayState } from '../../domain/days';
import styles from './DayCell.module.scss';

interface DayCellProps {
  state: DayState;
  isToday?: boolean;
  number: number;
  note?: string;
  /** Полное описание. Без него клетка только для вида, как в обозначениях */
  label?: string;
}

export function DayCell({ state, isToday = false, number, note, label }: DayCellProps) {
  return (
    <div
      className={`${styles.cell} ${styles[state]} ${isToday ? styles.today : ''}`}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <span className={styles.number}>{number}</span>
      {note && <span className={styles.note}>{note}</span>}
    </div>
  );
}
