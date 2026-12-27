import type { DayState } from '../../domain/days';
import styles from './DayCell.module.scss';

interface DayCellProps {
  state: DayState;
  isToday?: boolean;
  number: number;
  note?: string;
  /** Полное описание. Без него клетка только для вида, как в обозначениях */
  label?: string;
  /** Есть, если день можно отметить */
  onClick?: () => void;
}

export function DayCell({ state, isToday = false, number, note, label, onClick }: DayCellProps) {
  const className = `${styles.cell} ${styles[state]} ${isToday ? styles.today : ''}`;
  const content = (
    <>
      <span className={styles.number}>{number}</span>
      {note && <span className={styles.note}>{note}</span>}
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={className} aria-label={label} onClick={onClick}>
        {content}
      </button>
    );
  }
  return (
    <div
      className={className}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {content}
    </div>
  );
}
