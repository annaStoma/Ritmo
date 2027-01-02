import { HeartIcon } from '../../components/icons';
import type { DayState } from '../../domain/days';
import type { ISODate, Mark } from '../../domain/types';
import { ActivityDots } from './ActivityDots';
import styles from './DayCell.module.scss';

interface DayCellLook {
  state: DayState;
  isToday?: boolean;
  /** День уже прошёл: его число серое */
  isPast?: boolean;
  /** К этому дню перешли: он несколько раз мигает */
  isShown?: boolean;
  /** Отметки занятий, если их в этот день несколько */
  marks?: (Mark | null)[] | undefined;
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

const getClassName = ({ state, isToday, isPast, isShown, marks }: DayCellLook) =>
  `${styles.cell} ${styles[state]} ${isToday ? styles.today : ''} ${isPast ? styles.past : ''} ${isShown ? styles.shown : ''} ${marks ? styles.combined : ''}`;

/** Монета у суммы взноса, чтобы её не путали с датой. Общие значки в такой размер не читаются. */
const CoinIcon = () => (
  <svg viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
    <circle cx="5" cy="5" r="4.2" />
    <path d="M5 3v4" strokeLinecap="round" />
  </svg>
);

const RATED_STATES: (DayState | null)[] = ['bad', 'medium', 'fine', 'good'];

/** Больше сердечек в ряд не помещается, тогда остаётся одно с общей оценкой */
const MAX_HEARTS = 3;

/** Оценки для сердечек: у нескольких занятий своё у каждого сделанного. */
function getHearts({ state, marks }: Pick<DayCellLook, 'state' | 'marks'>) {
  const rated = (marks ?? [state]).filter((mark) => RATED_STATES.includes(mark));
  return rated.length > MAX_HEARTS ? [state].filter((mark) => RATED_STATES.includes(mark)) : rated;
}

function CellContent({ state, number, note, marks }: DayCellLook) {
  const hearts = getHearts({ state, marks });
  return (
    <>
      <span className={styles.number}>{number}</span>
      {hearts.length > 0 && (
        <span className={`${styles.hearts} ${hearts.length > 1 ? styles.several : ''}`}>
          {hearts.map((mark, index) => (
            <span key={index} style={{ color: `var(--heart-${mark})` }}>
              <HeartIcon />
            </span>
          ))}
        </span>
      )}
      {note && (
        <span className={styles.note}>
          {state === 'contributed' && <CoinIcon />}
          {note}
        </span>
      )}
      {marks && <ActivityDots marks={marks} />}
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
