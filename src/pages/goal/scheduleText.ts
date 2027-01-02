import { formatDate, formatRange } from '../../components/formatDate';
import type { DateRange } from '../../domain/dates';
import { formatMoney } from '../../components/formatNumber';
import { ALL_DAY } from '../../domain/rules';
import type { PlannedItem } from '../../domain/plan';
import type { Goal, ISODate, ScheduleRule } from '../../domain/types';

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

/** «пн, ср, пт в 19:00», «каждый день, весь день» */
export function describeRule({ weekdays, time }: Pick<ScheduleRule, 'weekdays' | 'time'>): string {
  const names = [...weekdays].sort().map((day) => WEEKDAYS[day - 1]?.toLowerCase());
  const days = names.length === 7 ? 'каждый день' : names.join(', ');
  return time === ALL_DAY ? `${days}, ${formatTime(time)}` : `${days} в ${time}`;
}

/** «2 – 31 января», «1 февраля – 31 марта», а если годы разные, то с годами. */
export function formatDates({ start, end }: DateRange): string {
  if (start === end) return formatDate(start, 'd MMMM');
  if (start.slice(0, 4) !== end.slice(0, 4)) return formatRange({ start, end });
  const isSameMonth = start.slice(0, 7) === end.slice(0, 7);
  return `${formatDate(start, isSameMonth ? 'd' : 'd MMMM')} – ${formatDate(end, 'd MMMM')}`;
}

/** Расписание цели словами, без закончившихся правил. Даты пишем, только если правило не на весь срок. */
export function describeSchedule(goal: Goal, today: ISODate): string[] {
  if (goal.kind === 'savings') {
    const last = goal.dayOfMonth > 28 ? ', а в коротком месяце в последний день' : '';
    return [
      `${formatMoney(goal.monthlyAmount, goal.currency)} каждый месяц, ${goal.dayOfMonth}-го числа${last}`,
    ];
  }
  if (goal.rules.length === 0) return ['Расписания пока нет'];
  const active = goal.rules
    .filter((rule) => rule.to >= today)
    .sort((a, b) => a.from.localeCompare(b.from));
  if (active.length === 0) return ['Расписание закончилось'];
  return active.map((rule) => {
    const from = rule.from > today && rule.from > goal.start ? `с ${formatDate(rule.from, 'd MMMM')}` : '';
    const to = rule.to < goal.end ? `по ${formatDate(rule.to, 'd MMMM')}` : '';
    const dates = [from, to].filter(Boolean).join(' ');
    const heading = [rule.name, dates].filter(Boolean).join(', ');
    const text = `${heading && `${heading}: `}${describeRule(rule)}`;
    return text.charAt(0).toUpperCase() + text.slice(1);
  });
}
