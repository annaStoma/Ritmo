import { formatDate } from '../../components/formatDate';
import { formatMoney } from '../../components/formatNumber';
import { plural } from '../../components/plural';
import type { Goal, ISODate, ScheduleRule } from '../../domain/types';

export const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

/** «пн, ср, пт в 19:00, 60 минут» */
export function describeRule({ weekdays, time, durationMin }: ScheduleRule): string {
  const days = [...weekdays].sort().map((day) => WEEKDAYS[day - 1]?.toLowerCase());
  return `${days.join(', ')} в ${time}, ${plural(durationMin, 'минута', 'минуты', 'минут')}`;
}

/** «157 ч 45 мин» */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} мин`;
  return rest === 0 ? `${hours} ч` : `${hours} ч ${rest} мин`;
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
    const text = `${dates && `${dates}: `}${describeRule(rule)}`;
    return text.charAt(0).toUpperCase() + text.slice(1);
  });
}

/** «930», «9:30» и «9.30» превращает в «09:30». Непонятный текст возвращает как есть. */
export function normalizeTime(text: string): string {
  const match = /^(\d{1,2})[:.\s]?(\d{2})$/.exec(text.trim()) ?? /^(\d{1,2})$/.exec(text.trim());
  return match ? `${match[1]?.padStart(2, '0')}:${match[2] ?? '00'}` : text;
}
