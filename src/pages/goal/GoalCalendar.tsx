import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { formatDate } from '../../components/formatDate';
import { getWeekday, isInRange } from '../../domain/dates';
import type { Day } from '../../domain/days';
import { getMonths, type Month } from '../../domain/months';
import type { Goal, ISODate } from '../../domain/types';
import { getStatusOptions } from '../day/dayForm';
import { clampDate, getDateByKey } from './calendarKeys';
import { DayButton } from './DayCell';
import { describeDay, getCellNote } from './dayText';
import styles from './GoalCalendar.module.scss';
import { WEEKDAYS } from './scheduleText';

function getSummary({ isFuture, done, planned }: Month): string {
  if (planned === 0) return 'Нет плана';
  return isFuture ? `План: ${planned}` : `${done} из ${planned}`;
}

function getMonthName(id: string): string {
  const name = formatDate(`${id}-01`, 'LLLL yyyy');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

interface GoalCalendarProps {
  goal: Goal;
  days: Day[];
  today: ISODate;
  onSelect: (date: ISODate) => void;
}

export function GoalCalendar({ goal, days, today, onSelect }: GoalCalendarProps) {
  const currentRef = useRef<HTMLElement>(null);
  const [focusedDate, setFocusedDate] = useState(today);
  // После переключения на другую цель прежний день может быть вне её срока
  const tabStop = isInRange(focusedDate, goal) ? focusedDate : clampDate(today, goal);

  // Только при открытии страницы: при переключении целей прокрутка сбивала бы с толку
  useEffect(() => {
    const month = currentRef.current;
    if (!month) return;
    const { top, bottom } = month.getBoundingClientRect();
    const visible = Math.min(bottom, window.innerHeight) - Math.max(top, 0);
    if (visible < (bottom - top) / 2) month.scrollIntoView({ block: 'nearest' });
  }, []);

  const getDate = (event: FocusEvent | KeyboardEvent) =>
    event.target instanceof HTMLElement ? event.target.dataset.date : undefined;

  const handleFocus = (event: FocusEvent) => {
    const date = getDate(event);
    if (date) setFocusedDate(date);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    // Alt и стрелка это «Назад» в браузере
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const date = getDate(event);
    const target = date && getDateByKey(event.key, date, goal);
    if (!target) return;
    event.preventDefault();
    event.currentTarget.querySelector<HTMLElement>(`[data-date="${target}"]`)?.focus();
  };

  return (
    <section className={styles.calendar} aria-labelledby="calendar-title">
      <h2 id="calendar-title">Календарь</h2>
      <div className={styles.months} onFocus={handleFocus} onKeyDown={handleKeyDown}>
        {getMonths(days, today).map((month) => (
          <section
            key={month.id}
            ref={month.isCurrent ? currentRef : undefined}
            className={month.isCurrent ? `${styles.month} ${styles.current}` : styles.month}
            aria-label={`${getMonthName(month.id)}${month.isCurrent ? ', текущий месяц' : ''}`}
          >
            <div className={styles.header}>
              <h3>{getMonthName(month.id)}</h3>
              <span>{getSummary(month)}</span>
            </div>
            <div className={styles.weekdays} aria-hidden="true">
              {WEEKDAYS.map((name) => (
                <span key={name}>{name.toLowerCase()}</span>
              ))}
            </div>
            <ol className={styles.days}>
              {month.cells.map(({ date, day }) => (
                <li key={date} style={{ gridColumnStart: getWeekday(date) }}>
                  {day ? (
                    <DayButton
                      date={date}
                      isTabStop={date === tabStop}
                      state={day.state}
                      isToday={day.isToday}
                      isPast={date < today}
                      marks={
                        day.activities.length > 1 ? day.activities.map(({ mark }) => mark) : undefined
                      }
                      number={Number(date.slice(8))}
                      note={getCellNote(day)}
                      label={describeDay(goal, day)}
                      onClick={
                        getStatusOptions(day, today).length > 0 ? () => onSelect(date) : undefined
                      }
                    />
                  ) : (
                    <span className={styles.outside} aria-hidden="true">
                      {Number(date.slice(8))}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </section>
  );
}
