import { formatMoney } from '../../components/formatNumber';
import type { DayState } from '../../domain/days';
import type { Quality } from '../../domain/types';
import type { WeekItem } from '../../domain/week';
import { formatTime } from '../goal/scheduleText';

/** Время дела или то, что стоит вместо него. */
export function getItemTime({ goal, time }: WeekItem): string {
  if (goal.kind === 'savings') return 'Взнос';
  return time ? formatTime(time) : 'Вне плана';
}

/** Название занятия или сумма взноса. */
export function getItemTitle({ goal, day, name }: WeekItem): string | undefined {
  if (goal.kind === 'savings') {
    return formatMoney(day.entry?.amount ?? goal.monthlyAmount, goal.currency);
  }
  return name;
}

export const isRated = (state: DayState): state is Quality =>
  state === 'bad' || state === 'medium' || state === 'fine' || state === 'good';
