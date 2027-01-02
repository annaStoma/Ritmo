import { formatDate } from '../../components/formatDate';
import { formatMoney } from '../../components/formatNumber';
import type { Day, DayState } from '../../domain/days';
import type { Goal } from '../../domain/types';
import { describePlan } from './scheduleText';

export const STATE_NAMES: Record<DayState, string> = {
  none: 'Нет плана',
  planned: 'Запланировано',
  unmarked: 'Не отмечено',
  good: 'Отлично',
  fine: 'Хорошо',
  medium: 'Средне',
  bad: 'Плохо',
  contributed: 'Взнос сделан',
  completed: 'Сделано',
  missed: 'Не было',
  moved: 'Перенесено',
  excused: 'Не учитывать',
};

/** Сумма для узкой клетки: 500, 15к, 1,2м */
export function formatShortAmount(amount: number): string {
  if (amount < 10_000) return String(Math.round(amount));
  if (amount < 1_000_000) return `${Math.round(amount / 1000)}к`;
  return `${(Math.round(amount / 100_000) / 10).toString().replace('.', ',')}м`;
}

/** Вторая строка в клетке: сумма или знак. */
export function getCellNote(day: Day): string {
  if (day.state === 'unmarked') return '?';
  if (day.state === 'contributed') return formatShortAmount(day.entry?.amount ?? 0);
  return day.state === 'completed' ? '✓' : '';
}

/** «среда, 31 марта, хорошо, вне плана, сегодня» */
export function describeDay(goal: Goal, day: Day): string {
  const { entry, planned, state } = day;
  const parts = [formatDate(day.date, 'EEEE, d MMMM'), STATE_NAMES[state].toLowerCase()];
  const isRatedApart = day.activities.length > 1 && day.activities.some(({ mark }) => mark);
  // Когда день уже отмечен, время не важно
  const plan = isRatedApart
    ? day.activities
        .map(({ name, mark }) => {
          const text = STATE_NAMES[mark ?? 'unmarked'].toLowerCase();
          return `${name ?? 'Без названия'}: ${text}`;
        })
        .join(', ')
    : planned && (entry ? planned.name : describePlan(planned));
  if (plan) parts.push(plan);
  if (entry?.status === 'done') {
    if (goal.kind === 'savings') {
      parts.push(formatMoney(entry.amount ?? goal.monthlyAmount, goal.currency));
    }
    if (!planned) parts.push('вне плана');
  } else if (entry?.movedTo && !planned) {
    parts.push(`на ${formatDate(entry.movedTo.date, 'd MMMM')}`);
  }
  for (const { name = 'Без названия', movedTo } of entry?.taken ?? []) {
    const where = movedTo ? `перенесено на ${formatDate(movedTo.date, 'd MMMM')}` : 'не учитывать';
    parts.push(`${name}: ${where}`);
  }
  if (day.isToday) parts.push('сегодня');
  return parts.join(', ');
}
