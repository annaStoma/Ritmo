import { parseNumber } from '../../components/formatNumber';
import { getAllowedStatuses, type Day } from '../../domain/days';
import { getMovedTo } from '../../domain/entries';
import { getOtherPlans, validateMove, type MoveError } from '../../domain/moves';
import { findRule } from '../../domain/plan';
import { ALL_DAY, isValidTime } from '../../domain/rules';
import type { DayEntry, EntryStatus, Goal, ISODate, Quality } from '../../domain/types';
import { formatTime } from '../goal/scheduleText';

export interface DayForm {
  /** null, пока ничего не выбрали */
  status: EntryStatus | null;
  quality: Quality | null;
  amount: string;
  moveDate: ISODate;
  moveTime: string;
  comment: string;
}

export type DayFormErrors = Partial<Record<keyof DayForm, string>>;

const MOVE_ERRORS: Record<MoveError, string> = {
  busy: 'Этот день уже занят этой целью. Выберите другой.',
  planChanged:
    'План на этот день вы уже меняли. Откройте его и нажмите «Вернуть в план» или выберите другой.',
  outsideGoal: 'Выберите день в пределах срока цели',
  nothingToMove: 'Этого дня больше нет в расписании. Перенос можно только удалить.',
};

/** Что можно выбрать в окне. Уже стоящая отметка доступна всегда, даже если план изменился. */
export function getStatusOptions(day: Day, today: ISODate): EntryStatus[] {
  const allowed = getAllowedStatuses(day, today);
  const current = day.entry?.status;
  return current && !allowed.includes(current) ? [current, ...allowed] : allowed;
}

export function createDayForm(goal: Goal, day: Day, today: ISODate): DayForm {
  const { entry, planned } = day;
  const ruleTime = goal.kind === 'schedule' ? findRule(goal.rules, day.date)?.time : undefined;
  const amount = entry?.amount ?? (goal.kind === 'savings' ? goal.monthlyAmount : undefined);
  // Взнос обычно просто подтверждают, а у занятия нужно выбрать оценку
  const isContribution = goal.kind === 'savings' && getStatusOptions(day, today).includes('done');
  return {
    status: entry?.status ?? (isContribution ? 'done' : null),
    quality: entry?.quality ?? null,
    amount: String(amount ?? '').replace('.', ','),
    moveDate: entry?.movedTo?.date ?? '',
    moveTime: entry?.movedTo?.time ?? planned?.time ?? ruleTime ?? '',
    comment: entry?.comment ?? '',
  };
}

/** Сразу говорит, что на выбранный день перенести нельзя. */
export function getMoveError(
  goal: Goal,
  entries: DayEntry[],
  from: ISODate,
  to: ISODate,
): string | undefined {
  const error = to ? validateMove(goal, entries, from, to) : null;
  return error ? MOVE_ERRORS[error] : undefined;
}

/** Что ещё запланировано на новый день. Это не ошибка: в один день бывает несколько целей. */
export function describeOtherPlans(
  goals: Goal[],
  entries: DayEntry[],
  goalId: Goal['id'],
  { moveDate, moveTime }: Pick<DayForm, 'moveDate' | 'moveTime'>,
): string | undefined {
  const plans = getOtherPlans(goals, entries, goalId, moveDate);
  if (plans.length === 0) return undefined;
  const names = (list: typeof plans) => list.map(({ goal }) => `«${goal.name}»`).join(', ');
  const same = plans.filter(({ time }) => time === moveTime && time !== ALL_DAY);
  if (same.length > 0) return `На это же время запланировано: ${names(same)}`;
  const list = plans.map(({ goal, time }) => `«${goal.name}»${time ? `, ${formatTime(time)}` : ''}`);
  return `В этот день ещё: ${list.join('; ')}`;
}

interface Context {
  goal: Goal;
  date: ISODate;
  entries: DayEntry[];
  id: string;
}

/** Проверяет форму. В отметку попадают только поля выбранного состояния. */
export function parseDayForm(
  form: DayForm,
  { goal, date, entries, id }: Context,
): { entry: DayEntry; errors?: undefined } | { errors: DayFormErrors } {
  if (!form.status || (form.status === 'done' && goal.kind === 'schedule' && !form.quality)) {
    return { errors: { status: 'Выберите один из вариантов' } };
  }
  const errors: DayFormErrors = {};
  const entry: DayEntry = { id, goalId: goal.id, date, status: form.status };
  const comment = form.comment.trim();
  if (comment) entry.comment = comment;

  if (form.status === 'done' && goal.kind === 'savings') {
    const amount = parseNumber(form.amount);
    if (amount === null || amount <= 0) errors.amount = 'Введите сумму больше нуля';
    else entry.amount = amount;
  }
  if (form.status === 'done' && goal.kind === 'schedule' && form.quality) {
    entry.quality = form.quality;
  }
  if (form.status === 'moved') {
    const moveError = getMoveError(goal, entries, date, form.moveDate);
    if (!form.moveDate) errors.moveDate = 'Выберите дату';
    else if (moveError) errors.moveDate = moveError;
    if (goal.kind === 'schedule' && !isValidTime(form.moveTime)) {
      errors.moveTime = 'Введите время';
    }
    entry.movedTo = getMovedTo(goal, form.moveDate, form.moveTime);
  }
  return Object.keys(errors).length > 0 ? { errors } : { entry };
}
