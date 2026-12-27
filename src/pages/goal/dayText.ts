import { formatDate } from '../../components/formatDate';
import { formatMoney } from '../../components/formatNumber';
import { plural } from '../../components/plural';
import type { Day, DayState } from '../../domain/days';
import type { Goal } from '../../domain/types';

export const STATE_NAMES: Record<DayState, string> = {
  none: 'Нет плана',
  planned: 'Запланировано',
  unmarked: 'Не отмечено',
  good: 'Хорошо',
  medium: 'Средне',
  bad: 'Плохо',
  contributed: 'Взнос сделан',
  missed: 'Пропущено',
  moved: 'Перенесено',
  excused: 'Не учитывать',
};

/** Сумма для узкой клетки: 500, 15к, 1,2м */
export function formatShortAmount(amount: number): string {
  if (amount < 10_000) return String(Math.round(amount));
  if (amount < 1_000_000) return `${Math.round(amount / 1000)}к`;
  return `${(Math.round(amount / 100_000) / 10).toString().replace('.', ',')}м`;
}

/** Вторая строка в клетке: минуты, сумма или знак. */
export function getCellNote(day: Day): string {
  if (day.state === 'moved') return '→';
  if (day.state === 'excused') return '–';
  if (day.entry?.status !== 'done') return '';
  if (day.state === 'contributed') return formatShortAmount(day.entry.amount ?? 0);
  return String(day.entry.minutes ?? day.planned?.minutes ?? '');
}

/** «среда, 31 марта, хорошо, 60 минут, вне плана, сегодня» */
export function describeDay(goal: Goal, day: Day): string {
  const { entry, planned, state } = day;
  const parts = [formatDate(day.date, 'EEEE, d MMMM'), STATE_NAMES[state].toLowerCase()];
  if (entry?.status === 'done') {
    const minutes = entry.minutes ?? planned?.minutes;
    if (goal.kind === 'savings') {
      parts.push(formatMoney(entry.amount ?? goal.monthlyAmount, goal.currency));
    } else if (minutes) {
      parts.push(plural(minutes, 'минута', 'минуты', 'минут'));
    }
    if (!planned) parts.push('вне плана');
  } else if (entry?.movedTo) {
    parts.push(`на ${formatDate(entry.movedTo.date, 'd MMMM')}`);
  } else if (planned?.time && !entry) {
    parts.push(planned.time);
  }
  if (day.isToday) parts.push('сегодня');
  return parts.join(', ');
}
