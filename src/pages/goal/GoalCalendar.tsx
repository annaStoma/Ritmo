import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { formatDate } from '../../components/formatDate';
import { OptionGroup } from '../../components/OptionGroup';
import { getWeekday, isInRange } from '../../domain/dates';
import type { Day } from '../../domain/days';
import { getMonths, getYears, type Month } from '../../domain/months';
import type { Goal, ISODate } from '../../domain/types';
import { getStatusOptions } from '../day/dayForm';
import { clampDate, getDateByKey } from './calendarKeys';
import { DayButton } from './DayCell';
import { describeDay, getCellNote } from './dayText';
import styles from './GoalCalendar.module.scss';
import { WEEKDAYS } from './scheduleText';

function getSummary({ isFuture, isOutside, done, planned }: Month): string {
  if (isOutside) return '';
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
  /** День, к которому нужно прокрутить и который нужно подсветить */
  shownDate?: ISODate | undefined;
  onSelect: (date: ISODate) => void;
}

export function GoalCalendar({ goal, days, today, shownDate, onSelect }: GoalCalendarProps) {
  const [focusedDate, setFocusedDate] = useState(shownDate ?? today);
  const years = getYears(goal);
  const [chosenYear, setChosenYear] = useState(shownDate?.slice(0, 4) ?? null);
  const monthsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!shownDate) return;
    monthsRef.current
      ?.querySelector(`[data-date="${shownDate}"]`)
      ?.scrollIntoView({ block: 'center' });
  }, [shownDate]);

  // Срок могли изменить, и выбранного года в нём уже нет
  const year =
    chosenYear && years.includes(chosenYear) ? chosenYear : clampDate(today, goal).slice(0, 4);
  /** Дни задачи в этом году: по ним ходят стрелками */
  const range = {
    start: clampDate(`${year}-01-01`, goal),
    end: clampDate(`${year}-12-31`, goal),
  };
  const months = getMonths(days, today, year, goal.kind === 'dates');
  /** Дни, на которые можно перейти: в бледных месяцах их нет */
  const dates = months.flatMap(({ cells }) => cells.flatMap(({ date, day }) => (day ? [date] : [])));
  const wanted = isInRange(focusedDate, range) ? focusedDate : clampDate(today, range);
  const tabStop = dates.find((date) => date >= wanted) ?? dates.at(-1);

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
    const wantedDate = date && getDateByKey(event.key, date, range);
    if (!wantedDate) return;
    // Через бледные месяцы переходим к ближайшему дню в ту же сторону
    const target =
      (wantedDate < date
        ? dates.findLast((item) => item <= wantedDate)
        : dates.find((item) => item >= wantedDate)) ?? date;
    event.preventDefault();
    event.currentTarget.querySelector<HTMLElement>(`[data-date="${target}"]`)?.focus();
  };

  return (
    <section className={styles.calendar} aria-labelledby="calendar-title">
      <div className={styles.top}>
        <h2 id="calendar-title">Календарь</h2>
        {years.length > 1 && (
          <div className={styles.years}>
            <OptionGroup
              isSegmented
              isLabelHidden
              label="Год"
              options={years.map((value) => ({ value, label: value }))}
              value={year}
              onChange={setChosenYear}
            />
          </div>
        )}
      </div>
      <div ref={monthsRef} className={styles.months} onFocus={handleFocus} onKeyDown={handleKeyDown}>
        {months.map((month) => (
          <section
            key={month.id}
            className={[
              styles.month,
              month.isCurrent && styles.current,
              month.isOutside && styles.empty,
            ]
              .filter(Boolean)
              .join(' ')}
            // В этом месяце задачи нет, он только показывает её место в году
            aria-hidden={month.isOutside}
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
                      isShown={date === shownDate}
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
