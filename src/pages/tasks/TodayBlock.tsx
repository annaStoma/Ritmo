import { Button } from '../../components/Button';
import { formatDate } from '../../components/formatDate';
import { getGoalColors } from '../../components/goalColors';
import { HeartIcon } from '../../components/icons';
import { getCityName, useTimeZoneChoice } from '../../components/timeZone';
import { useCurrentTime } from '../../components/useToday';
import type { ISODate } from '../../domain/types';
import type { WeekItem } from '../../domain/week';
import { GoalMark } from '../day/GoalMark';
import { STATE_NAMES } from '../goal/dayText';
import { getItemTime, getItemTitle, isRated } from '../week/weekText';
import styles from './TodayBlock.module.scss';

/** Отдельно, чтобы раз в минуту перерисовывались только часы. */
function Clock() {
  const time = useCurrentTime();
  const zone = useTimeZoneChoice();
  return (
    <>
      <time className={styles.clock} dateTime={time}>
        {time}
      </time>
      {/* Время может не совпадать с часами устройства, поэтому подписываем, где оно такое */}
      {zone !== 'auto' && ` (${getCityName(zone)})`}
    </>
  );
}

interface TodayBlockProps {
  items: WeekItem[];
  today: ISODate;
  onMark: (item: WeekItem) => void;
}

/** Сегодняшние дела: одно занятие на строку, у всех строк одинаковый порядок. */
export function TodayBlock({ items, today, onMark }: TodayBlockProps) {
  return (
    <section className={styles.block} aria-labelledby="today-title">
      <div className={styles.header}>
        <h2 id="today-title">Сегодня</h2>
        <p>
          {formatDate(today, 'EEEE, d MMMM')}, <Clock />
        </p>
      </div>
      {items.length === 0 ? (
        <p className={styles.empty}>На сегодня ничего не запланировано</p>
      ) : (
        <ul>
          {items.map((item) => {
            const { id, goal, state, isPassed } = item;
            const title = getItemTitle(item);
            const isMarked = state !== 'planned' && state !== 'unmarked';
            const action = isMarked ? 'Изменить' : 'Отметить';
            return (
              <li key={id} style={getGoalColors(goal.color)}>
                <span className={`${styles.time} ${isPassed ? styles.passed : ''}`}>{getItemTime(item)}</span>
                <div className={styles.info}>
                  <div className={styles.session}>
                    <GoalMark goal={goal} isTitle />
                    {title && <span className={styles.name}>{title}</span>}
                  </div>
                  {isMarked && (
                    <span className={styles.state}>
                      {isRated(state) && (
                        <span style={{ color: `var(--heart-${state})` }}>
                          <HeartIcon />
                        </span>
                      )}
                      {STATE_NAMES[state]}
                    </span>
                  )}
                </div>
                <Button
                  isSmall
                  variant={isMarked ? 'quiet' : 'accent'}
                  aria-label={[`${action}: ${goal.name}`, title].filter(Boolean).join(', ')}
                  onClick={() => onMark(item)}
                >
                  {action}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
