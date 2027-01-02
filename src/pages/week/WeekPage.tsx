import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { DialogPresence } from '../../components/DialogPresence';
import { formatDate } from '../../components/formatDate';
import { getGoalColors } from '../../components/goalColors';
import { BackIcon, ForwardIcon, HeartIcon } from '../../components/icons';
import { PageTitle } from '../../components/PageTitle';
import { guardEdit } from '../../components/useSyncWarning';
import { useCurrentTime, useToday } from '../../components/useToday';
import { getWeekday, shiftDate } from '../../domain/dates';
import { getWeek, getWeekRange, getWeekSummary, type WeekItem } from '../../domain/week';
import { useAppStore } from '../../store/useAppStore';
import { DayDialog } from '../day/DayDialog';
import { getStatusOptions } from '../day/dayForm';
import { STATE_NAMES } from '../goal/dayText';
import { formatDates } from '../goal/scheduleText';
import { WeekItemDialog } from './WeekItemDialog';
import styles from './WeekPage.module.scss';
import { getItemTime, getItemTitle, isRated } from './weekText';

export function WeekPage() {
  const { goals, entries } = useAppStore((state) => state.data);
  const today = useToday();
  const now = useCurrentTime();
  const [selected, setSelected] = useState<WeekItem | null>(null);
  const [marking, setMarking] = useState<WeekItem | null>(null);
  const [isNext, setIsNext] = useState(false);
  const todayRef = useRef<HTMLElement>(null);

  // На телефоне дни идут друг под другом, и сегодняшний может быть ниже экрана
  useEffect(() => {
    const block = todayRef.current;
    if (block && block.getBoundingClientRect().top > window.innerHeight * 0.7) {
      block.scrollIntoView({ block: 'start' });
    }
  }, []);

  const markingGoal = goals.find(({ id }) => id === marking?.goal.id);
  const date = isNext ? shiftDate(today, 7) : today;
  const week = getWeek(goals, entries, today, date, now);
  const { total, done, ahead } = getWeekSummary(week);

  return (
    <div className={styles.page}>
      <PageTitle text="Планы на неделю" />
      <div className={styles.header}>
        <div>
          <h1>{isNext ? 'Планы на следующую неделю' : 'Планы на неделю'}</h1>
          <p role="status">
            {formatDates(getWeekRange(date))}
            {total > 0 && (
              <>
                {' · '}
                {isNext ? (
                  <>
                    запланировано <strong>{total}</strong>
                  </>
                ) : (
                  <>
                    сделано{' '}
                    <strong>
                      {done} из {total}
                    </strong>
                    , впереди <strong>{ahead}</strong>
                  </>
                )}
              </>
            )}
          </p>
        </div>
        <Button onClick={() => setIsNext(!isNext)}>
          {isNext ? (
            <>
              <BackIcon />
              Текущая неделя
            </>
          ) : (
            <>
              Следующая неделя
              <ForwardIcon />
            </>
          )}
        </Button>
      </div>

      <div className={styles.week}>
        {week.map(({ date, items }) => {
          const isToday = date === today;
          return (
            <section
              key={date}
              ref={isToday ? todayRef : undefined}
              className={`${styles.day} ${getWeekday(date) > 5 ? styles.weekend : ''} ${isToday ? styles.today : ''} ${date < today ? styles.past : ''}`}
              aria-labelledby={`day-${date}`}
            >
              <h2 id={`day-${date}`}>
                <span className={styles.number}>{formatDate(date, 'd')}</span>
                <span className={styles.weekday}>
                  {formatDate(date, 'EEEE')}
                  <small>{isToday ? 'сегодня' : formatDate(date, 'MMMM')}</small>
                </span>
              </h2>
              {items.length === 0 ? (
                <p className={styles.empty}>Ничего не запланировано</p>
              ) : (
                <ul>
                  {items.map((item) => {
                    const { id, goal, state, isPassed } = item;
                    const title = getItemTitle(item);
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          className={`${styles.item} ${state === 'missed' ? styles.missed : ''}`}
                          style={getGoalColors(goal.color)}
                          onClick={() => setSelected(item)}
                        >
                          <span className={`${styles.time} ${isPassed ? styles.passed : ''}`}>{getItemTime(item)}</span>
                          <strong>{goal.name}</strong>
                          {title && <span>{title}</span>}
                          {state !== 'planned' && (
                            <span className={styles.state}>
                              {isRated(state) && (
                                <span style={{ color: `var(--heart-${state})` }}>
                                  <HeartIcon />
                                </span>
                              )}
                              {STATE_NAMES[state]}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      <DialogPresence>
        {selected && (
          <WeekItemDialog
            item={selected}
            today={today}
            onMark={
              getStatusOptions(selected.day, today).length > 0
                ? guardEdit(() => {
                    setMarking(selected);
                    setSelected(null);
                  })
                : undefined
            }
            onClose={() => setSelected(null)}
          />
        )}
      </DialogPresence>
      <DialogPresence>
        {marking && markingGoal && (
          <DayDialog
            isGoalShown
            goal={markingGoal}
            date={marking.day.date}
            today={today}
            onClose={() => setMarking(null)}
          />
        )}
      </DialogPresence>
    </div>
  );
}
