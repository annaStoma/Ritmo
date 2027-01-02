import { getWeekday, listDates, shiftDate, type DateRange } from './dates';
import { getGoalDays, type Day, type DayState } from './days';
import { ALL_DAY } from './rules';
import type { DayEntry, Goal, ISODate, Mark } from './types';

/** Одно дело в плане недели: занятие или взнос. */
export interface WeekItem {
  id: string;
  goal: Goal;
  day: Day;
  /** null у взносов и занятий вне плана */
  time: string | null;
  name?: string | undefined;
  /** У каждого занятия дня своё состояние */
  state: DayState;
  /** День прошёл или сегодня уже наступило время занятия */
  isPassed: boolean;
}

export interface WeekDay {
  date: ISODate;
  items: WeekItem[];
}

/** Неделя с понедельника по воскресенье, в которую входит дата. */
export function getWeekRange(date: ISODate): DateRange {
  const start = shiftDate(date, 1 - getWeekday(date));
  return { start, end: shiftDate(start, 6) };
}

/** Перенесённое стоит на новом дне, а то, что решили не учитывать, делать не нужно */
const NO_PLAN: DayState[] = ['none', 'moved', 'excused'];

function getItems(goal: Goal, day: Day, today: ISODate, now: string): WeekItem[] {
  if (NO_PLAN.includes(day.state)) return [];
  const isPassed = (time: string | null) =>
    day.date < today || (day.date === today && time !== null && time !== ALL_DAY && time < now);
  const getState = (time: string | null, mark: Mark | null): DayState => {
    if (goal.kind === 'savings') return day.state;
    if (goal.kind === 'dates' && mark && mark !== 'missed') return 'completed';
    return mark ?? (isPassed(time) ? 'unmarked' : 'planned');
  };
  return day.activities.map(({ name, time, mark }, index) => ({
    id: `${goal.id} ${index}`,
    goal,
    day,
    time: goal.kind === 'savings' ? null : time,
    name,
    isPassed: isPassed(time),
    state: getState(time, mark),
  }));
}

// Сначала дела на весь день, потом по времени, без времени последними
const getOrder = ({ time }: WeekItem) => (time === ALL_DAY ? '' : (time ?? '99:99'));

/**
 * Дела всех целей на неделю с этой датой по дням, из каких бы сроков они ни были.
 * now это время HH:mm: сегодняшние занятия, которые уже прошли, ждут отметки.
 */
export function getWeek(
  goals: Goal[],
  entries: DayEntry[],
  today: ISODate,
  date: ISODate = today,
  now = '00:00',
): WeekDay[] {
  const items = goals.flatMap((goal) =>
    getGoalDays(goal, entries, today).flatMap((day) => getItems(goal, day, today, now)),
  );
  return listDates(getWeekRange(date)).map((weekDate) => ({
    date: weekDate,
    items: items
      .filter(({ day }) => day.date === weekDate)
      .sort((a, b) => getOrder(a).localeCompare(getOrder(b))),
  }));
}

/**
 * Сегодняшние дела всех задач. Каждое занятие отдельно, даже если у задачи их несколько.
 * now это время HH:mm, как в getWeek.
 */
export function getTodayItems(
  goals: Goal[],
  entries: DayEntry[],
  today: ISODate,
  now = '00:00',
): WeekItem[] {
  return getWeek(goals, entries, today, today, now).find(({ date }) => date === today)?.items ?? [];
}

export interface WeekSummary {
  total: number;
  done: number;
  /** Без отметки, и время ещё не прошло */
  ahead: number;
}

export function getWeekSummary(days: WeekDay[]): WeekSummary {
  const states = days.flatMap(({ items }) => items.map(({ state }) => state));
  const ahead = states.filter((state) => state === 'planned').length;
  const notDone = states.filter((state) => state === 'missed' || state === 'unmarked').length;
  return { total: states.length, done: states.length - ahead - notDone, ahead };
}
