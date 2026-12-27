import { parseNumber } from '../../components/formatNumber';
import { getAllowedStatuses, type Day } from '../../domain/days';
import { getMovedTo } from '../../domain/entries';
import { validateMove, type MoveError } from '../../domain/moves';
import { findActiveRule } from '../../domain/plan';
import type { DayEntry, EntryStatus, Goal, ISODate, Quality } from '../../domain/types';
import { normalizeTime } from '../goal/scheduleText';

export interface DayForm {
  status: EntryStatus;
  /** null, пока оценку не выбрали */
  quality: Quality | null;
  minutes: string;
  amount: string;
  moveDate: ISODate;
  moveTime: string;
  comment: string;
}

export type DayFormErrors = Partial<Record<keyof DayForm, string>>;

const MOVE_ERRORS: Record<MoveError, string> = {
  busy: 'На этот день уже есть занятие. Выберите другой.',
  outsideGoal: 'Выберите день в пределах срока цели',
  nothingToMove: 'В этот день больше нет занятия по расписанию. Перенос можно только удалить.',
};

/** Что можно выбрать в окне. Уже стоящая отметка доступна всегда, даже если план изменился. */
export function getStatusOptions(day: Day, today: ISODate): EntryStatus[] {
  const allowed = getAllowedStatuses(day, today);
  const current = day.entry?.status;
  return current && !allowed.includes(current) ? [current, ...allowed] : allowed;
}

export function createDayForm(goal: Goal, day: Day, today: ISODate): DayForm {
  const { entry, planned } = day;
  const rule = goal.kind === 'schedule' ? findActiveRule(goal.rules, day.date) : undefined;
  const minutes = entry?.minutes ?? planned?.minutes ?? rule?.durationMin;
  const amount = entry?.amount ?? (goal.kind === 'savings' ? goal.monthlyAmount : undefined);
  return {
    status: entry?.status ?? getStatusOptions(day, today)[0] ?? 'done',
    quality: entry?.quality ?? null,
    minutes: String(minutes ?? ''),
    amount: String(amount ?? '').replace('.', ','),
    moveDate: entry?.movedTo?.date ?? '',
    moveTime: entry?.movedTo?.time ?? planned?.time ?? rule?.time ?? '',
    comment: entry?.comment ?? '',
  };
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
  const errors: DayFormErrors = {};
  const entry: DayEntry = { id, goalId: goal.id, date, status: form.status };
  const comment = form.comment.trim();
  if (comment) entry.comment = comment;

  if (form.status === 'done' && goal.kind === 'savings') {
    const amount = parseNumber(form.amount);
    if (amount === null || amount <= 0) errors.amount = 'Введите сумму больше нуля';
    else entry.amount = amount;
  }
  if (form.status === 'done' && goal.kind === 'schedule') {
    if (form.quality) entry.quality = form.quality;
    else errors.quality = 'Выберите оценку';
    const minutes = parseNumber(form.minutes);
    if (minutes === null || !Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      errors.minutes = 'Целое число от 1 до 1440';
    } else entry.minutes = minutes;
  }
  if (form.status === 'moved') {
    const time = normalizeTime(form.moveTime);
    const moveError = form.moveDate ? validateMove(goal, entries, date, form.moveDate) : null;
    if (!form.moveDate) errors.moveDate = 'Выберите дату';
    else if (moveError) errors.moveDate = MOVE_ERRORS[moveError];
    if (goal.kind === 'schedule' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
      errors.moveTime = 'Время в виде 19:00';
    }
    entry.movedTo = getMovedTo(goal, form.moveDate, time);
  }
  return Object.keys(errors).length > 0 ? { errors } : { entry };
}
