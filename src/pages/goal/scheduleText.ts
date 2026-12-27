import { formatDate } from '../../components/formatDate';
import { formatMoney } from '../../components/formatNumber';
import { ALL_DAY } from '../../domain/rules';
import type { PlannedItem } from '../../domain/plan';
import type { Goal, ISODate, ScheduleRule } from '../../domain/types';

export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** «19:00» или «весь день» */
export const formatTime = (time: string) => (time === ALL_DAY ? 'весь день' : time);

/** «Силовая», а если занятий несколько и время у них разное: «Кардио 18:00, Силовая 19:00» */
export function describeActivities({ name, time, activities }: PlannedItem): string {
  if (!activities || activities.every((item) => item.time === time)) return name ?? '';
  return activities
    .map((item) => [item.name, formatTime(item.time)].filter(Boolean).join(' '))
    .join(', ');
}

/** То же вместе со временем: «Силовая, 19:00» */
export function describePlan(planned: PlannedItem): string {
  const text = describeActivities(planned);
  const hasTimes = text !== (planned.name ?? '');
  return [text, !hasTimes && planned.time && formatTime(planned.time)].filter(Boolean).join(', ');
}

/** «пн, ср, пт в 19:00», «каждый день, весь день» */
export function describeRule({ weekdays, time }: Pick<ScheduleRule, 'weekdays' | 'time'>): string {
  const names = [...weekdays].sort().map((day) => WEEKDAYS[day - 1]?.toLowerCase());
  const days = names.length === 7 ? 'каждый день' : names.join(', ');
  return time === ALL_DAY ? `${days}, ${formatTime(time)}` : `${days} в ${time}`;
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
  const active = goal.rules.filter((rule) => rule.to >= today);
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
