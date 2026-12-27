import type { DayState } from '../../domain/days';
import type { ISODate } from '../../domain/types';
import { ActivityDots } from './ActivityDots';
import styles from './DayCell.module.scss';

interface DayCellLook {
  state: DayState;
  isToday?: boolean;
  /** Сколько занятий в этот день, если их несколько */
  activityCount?: number | undefined;
  number: number;
  note?: string;
}

interface DayButtonProps extends DayCellLook {
  date: ISODate;
  /** Полное описание для скринридера */
  label: string;
  /** Tab останавливается только на одном дне календаря, по остальным ходят стрелками */
  isTabStop: boolean;
  /** Нет, если день нельзя отметить. Прочитать его с клавиатуры всё равно можно */
  onClick?: () => void;
}

const getClassName = ({ state, isToday, activityCount }: DayCellLook) =>
  `${styles.cell} ${styles[state]} ${isToday ? styles.today : ''} ${activityCount ? styles.combined : ''}`;

/** Монета у суммы взноса, чтобы её не путали с датой. Общие значки в такой размер не читаются. */
const CoinIcon = () => (
  <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
    <circle cx="5" cy="5" r="4.2" />
    <path d="M5 3v4" strokeLinecap="round" />
  </svg>
);

function CellContent({ state, number, note, activityCount }: DayCellLook) {
  return (
    <>
      <span className={styles.number}>{number}</span>
      {note && (
        <span className={styles.note}>
          {state === 'contributed' && <CoinIcon />}
          {note}
        </span>
      )}
      {activityCount && <ActivityDots count={activityCount} />}
    </>
  );
}

/** Клетка только для вида, как в обозначениях. */
export function DayCell(props: DayCellLook) {
  return (
    <div className={getClassName(props)} aria-hidden="true">
      <CellContent {...props} />
    </div>
  );
}

export function DayButton({ date, label, isTabStop, onClick, ...look }: DayButtonProps) {
  return (
    <button
      type="button"
      className={getClassName(look)}
      data-date={date}
      tabIndex={isTabStop ? 0 : -1}
      aria-label={label}
      aria-disabled={!onClick}
      onClick={onClick}
    >
      <CellContent {...look} />
    </button>
  );
}
