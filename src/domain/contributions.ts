import { getLastDayOfMonth, isInRange, shiftDate } from './dates';
import type { DayEntry, ISODate, PreviousDay, SavingsGoal } from './types';

/** День взноса в месяце, на который приходится дата. Если такого дня нет, то последний. */
export function getContributionDay(goal: SavingsGoal, date: ISODate): number {
  return Math.min(getChosenDay(goal, date), getLastDayOfMonth(date));
}

function getChosenDay({ previousDays = [], dayOfMonth }: SavingsGoal, date: ISODate): number {
  return previousDays.find((range) => isInRange(date, range))?.dayOfMonth ?? dayOfMonth;
}

const getMonth = (date: ISODate) => date.slice(0, 7);

function listMonths(goal: SavingsGoal): { start: ISODate; end: ISODate }[] {
  const months = [];
  for (let start = `${getMonth(goal.start)}-01`; start <= goal.end; ) {
    const end = shiftDate(start, getLastDayOfMonth(start) - 1);
    months.push({ start, end });
    start = shiftDate(end, 1);
  }
  return months;
}

/**
 * Меняет день взноса. Прошедшие месяцы и месяцы с отметками остаются с прежним днём.
 * Текущий месяц без отметок тоже, если новый день в нём уже прошёл: иначе в прошлом
 * появился бы взнос, которого не было в плане.
 */
export function changeDayOfMonth(
  goal: SavingsGoal,
  dayOfMonth: number,
  entries: DayEntry[],
  today: ISODate,
): SavingsGoal {
  if (dayOfMonth === goal.dayOfMonth) return goal;
  const next: SavingsGoal = { ...goal, dayOfMonth };
  delete next.previousDays;

  // Взнос могли перенести в другой месяц, поэтому не трогаем оба
  const marked = new Set(
    entries
      .filter((entry) => entry.goalId === goal.id)
      .flatMap(({ date, movedTo }) => (movedTo ? [date, movedTo.date] : [date]))
      .map(getMonth),
  );
  const isKept = ({ start, end }: { start: ISODate; end: ISODate }) => {
    if (marked.has(getMonth(start)) || end < today) return true;
    const newDate = `${getMonth(start)}-${String(getContributionDay(next, start)).padStart(2, '0')}`;
    return newDate < today;
  };

  const previousDays: PreviousDay[] = [];
  for (const month of listMonths(goal)) {
    const day = getChosenDay(goal, month.start);
    if (day === dayOfMonth || !isKept(month)) continue;
    const last = previousDays.at(-1);
    if (last?.dayOfMonth === day && shiftDate(last.end, 1) === month.start) last.end = month.end;
    else previousDays.push({ ...month, dayOfMonth: day });
  }
  return previousDays.length > 0 ? { ...next, previousDays } : next;
}
