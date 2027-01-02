import { formatDate, formatRange } from '../../components/formatDate';
import type { DateRange } from '../../domain/dates';
import { formatMoney } from '../../components/formatNumber';
import { ALL_DAY } from '../../domain/rules';
import { buildPlan, type PlannedItem } from '../../domain/plan';
import type { DayEntry, Goal, ISODate, ScheduleRule } from '../../domain/types';

export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** «19:00» или «весь день» */
export const formatTime = (time: string) => (time === ALL_DAY ? 'весь день' : time);

/** «Силовая, 19:00», а если занятий несколько и время разное: «Кардио 18:00, Силовая 19:00» */
export function describePlan({ name, time, activities }: PlannedItem): string {
  if (activities?.some((item) => item.time !== time)) {
    return activities
      .map((item) => [item.name, formatTime(item.time)].filter(Boolean).join(' '))
      .join(', ');
  }
  return [name, time && formatTime(time)].filter(Boolean).join(', ');
}

/** «пн, ср, пт» или «каждый день» */
function describeWeekdays(weekdays: number[]): string {
  const names = [...weekdays].sort().map((day) => WEEKDAYS[day - 1]?.toLowerCase());
  return names.length === 7 ? 'каждый день' : names.join(', ');
}

/** «пн, ср, пт в 19:00», «каждый день, весь день» */
export function describeRule({ weekdays, time }: Pick<ScheduleRule, 'weekdays' | 'time'>): string {
  const days = describeWeekdays(weekdays);
  return time === ALL_DAY ? `${days}, ${formatTime(time)}` : `${days} в ${time}`;
}

/** «2 – 31 января», «1 февраля – 31 марта», а если годы разные, то с годами. */
export function formatDates({ start, end }: DateRange): string {
  if (start === end) return formatDate(start, 'd MMMM');
  if (start.slice(0, 4) !== end.slice(0, 4)) return formatRange({ start, end });
  const isSameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${formatDate(start, isSameMonth ? 'd' : 'd MMMM')} – ${formatDate(end, 'd MMMM')}`;
}

/** Строка расписания на странице задачи */
export interface ScheduleLine {
  /** Время или сумма взноса */
  mark?: string;
  /** Название занятия или дата дела */
  title?: string | undefined;
  /** Дни недели и даты, если правило не на весь срок */
  text?: string;
}

/** Расписание задачи по строкам, без закончившихся правил. */
export function getScheduleLines(
  goal: Goal,
  today: ISODate,
  entries: DayEntry[] = [],
): ScheduleLine[] {
  if (goal.kind === 'savings') {
    const last = goal.dayOfMonth > 28 ? ', а в коротком месяце в последний день' : '';
    return [
      {
        mark: formatMoney(goal.monthlyAmount, goal.currency),
        text: `каждый месяц, ${goal.dayOfMonth}-го числа${last}`,
      },
    ];
  }
  if (goal.kind === 'dates') {
    // По плану, а не по датам задачи: день могли перенести
    return [...buildPlan(goal, entries).values()].map(({ date, time }) => ({
      mark: formatTime(time ?? ALL_DAY),
      title: formatDate(date, 'd MMMM yyyy'),
    }));
  }
  if (goal.rules.length === 0) return [{ text: 'Расписания пока нет' }];
  const active = goal.rules
    .filter((rule) => rule.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from));
  if (active.length === 0) return [{ text: 'Расписание закончилось' }];
  return active.map((rule) => {
    const from = rule.from > today && rule.from > goal.start ? `с ${formatDate(rule.from, 'd MMMM')}` : '';
    const to = rule.to < goal.end ? `по ${formatDate(rule.to, 'd MMMM')}` : '';
    const dates = [from, to].filter(Boolean).join(' ');
    return {
      mark: formatTime(rule.time),
      title: rule.name,
      text: [describeWeekdays(rule.weekdays), dates].filter(Boolean).join(' · '),
    };
  });
}
