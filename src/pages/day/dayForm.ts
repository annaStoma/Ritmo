import { formatDate } from '../../components/formatDate';
import { parseNumber } from '../../components/formatNumber';
import { getWeekday } from '../../domain/dates';
import { getAllowedStatuses, getGoalDays, type Day } from '../../domain/days';
import { getMovedTo } from '../../domain/entries';
import { getOtherPlans, validateMove, type MoveError } from '../../domain/moves';
import { findRule, type Activity } from '../../domain/plan';
import { ALL_DAY, isValidTime } from '../../domain/rules';
import type { DayEntry, EntryStatus, Goal, ISODate, Mark, Quality } from '../../domain/types';
import { formatTime } from '../goal/scheduleText';

export const EXTRA = 'extra';

export interface DayForm {
  /** null, пока ничего не выбрали */
  status: EntryStatus | null;
  quality: Quality | null;
  /** Если занятий несколько: отметки по id занятия. status тогда done */
  marks: Record<string, Mark>;
  /** id занятий, которые переносят или не учитывают. null, пока не выбирали */
  taken: string[] | null;
  amount: string;
  moveDate: ISODate;
  moveTime: string;
  comment: string;
  /** Для занятия вне плана: EXTRA или дата дня, вместо которого оно было. null, пока не выбрали */
  replaces: string | null;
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

/**
 * Занятия, которые отмечают по отдельности. Пусто, если занятие одно.
 * replaced это день, вместо которого было занятие: отмечаем то, что стояло там.
 */
export function getRatedActivities(
  goal: Goal,
  entries: DayEntry[],
  day: Day,
  today: ISODate,
  replaced?: ISODate,
): Activity[] {
  let source: Day | undefined = day;
  if (replaced) {
    source = getGoalDays(goal, entries, today).find(({ date }) => date === replaced);
  } else if (day.entry?.status === 'moved' || day.entry?.taken) {
    // Сейчас этих занятий на дне нет, но с новой отметкой они вернутся
    const others = entries.filter((entry) => entry !== day.entry);
    source = getGoalDays(goal, others, today).find(({ date }) => date === day.date);
  }
  return (source?.activities ?? []).flatMap(({ id, name, time }) =>
    id && time ? [{ id, name, time }] : [],
  );
}

export interface Taken {
  /** Занятия без отметки: из них выбирают, что перенести или не учитывать */
  open: Activity[];
  /** Выбранные */
  taken: Activity[];
  /** Выбрали весь день */
  isWholeDay: boolean;
}

/** Каких занятий коснётся перенос или «Не учитывать». previous это те, которых он касается сейчас. */
export function getTaken(
  { marks, taken: chosen }: Pick<DayForm, 'marks' | 'taken'>,
  activities: Activity[],
  previous: Activity[] = [],
): Taken {
  // Перенесённого занятия в расписании могло уже не стать
  const gone = previous.filter(({ id }) => !activities.some((item) => item.id === id));
  const all = [...activities, ...gone];
  const open = all.filter(({ id }) => !marks[id]);
  const ids = chosen ?? (previous.length > 0 ? previous : open).map(({ id }) => id);
  const taken = open.filter(({ id }) => ids.includes(id));
  return { open, taken, isWholeDay: gone.length === 0 && taken.length === all.length };
}

export function createDayForm(goal: Goal, day: Day, today: ISODate): DayForm {
  const { entry, planned } = day;
  const ruleTime = goal.kind === 'schedule' ? findRule(goal.rules, day.date)?.time : undefined;
  const amount = entry?.amount ?? (goal.kind === 'savings' ? goal.monthlyAmount : undefined);
  // Взнос обычно просто подтверждают, а у занятия нужно выбрать оценку
  const isContribution = goal.kind === 'savings' && getStatusOptions(day, today).includes('done');
  return {
    status: entry?.taken
      ? entry.movedTo
        ? 'moved'
        : 'excused'
      : (entry?.status ?? (isContribution ? 'done' : null)),
    quality: entry?.quality ?? null,
    marks: Object.fromEntries(
      day.activities.flatMap(({ id, mark }) => (id && mark ? [[id, mark]] : [])),
    ),
    taken: null,
    amount: String(amount ?? '').replace('.', ','),
    moveDate: entry?.movedTo?.date ?? '',
    moveTime: entry?.movedTo?.time ?? planned?.time ?? ruleTime ?? '',
    comment: entry?.comment ?? '',
    replaces: entry?.status === 'done' ? EXTRA : null,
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
  /** Дни, вместо которых могло быть занятие вне плана */
  missed?: ISODate[];
  /** Занятия, которые отмечают по отдельности */
  activities?: Activity[];
}

/** Проверяет форму. В отметку попадают только поля выбранного состояния. */
export function parseDayForm(
  form: DayForm,
  { goal, date, entries, id, missed = [], activities = [] }: Context,
): { entry: DayEntry; errors?: undefined } | { errors: DayFormErrors } {
  const previous = entries.find((item) => item.goalId === goal.id && item.date === date);
  const isPlanChange = form.status === 'moved' || form.status === 'excused';
  const { taken, isWholeDay } = getTaken(form, activities, previous?.taken);
  const marks = activities.flatMap((activity) => {
    const mark = form.marks[activity.id];
    return mark ? [{ ...activity, mark }] : [];
  });
  // Вместе с переносом сохраняются и отметки остальных занятий
  const isRatedApart = activities.length > 0 && (!isPlanChange || marks.length > 0);
  const isUnrated = isRatedApart
    ? marks.length === 0
    : form.status === 'done' && goal.kind === 'schedule' && !form.quality;
  if (!form.status || isUnrated) {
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
  if (isRatedApart) {
    entry.activities = marks;
    entry.status = marks.some(({ mark }) => mark !== 'missed') ? 'done' : 'missed';
    if (missed.length > 0 && entry.status === 'missed') {
      errors.status = 'Отметьте хотя бы одно сделанное занятие';
    }
  } else if (form.status === 'done' && goal.kind === 'schedule' && form.quality) {
    entry.quality = form.quality;
  }
  if (form.status === 'done' && missed.length > 0 && !form.replaces) {
    errors.replaces = 'Выберите один из вариантов';
  }
  // Если отметили всё, переносить уже нечего
  const hasTaken = isPlanChange && (isWholeDay || taken.length > 0);
  if (hasTaken && !isWholeDay) entry.taken = taken;
  if (isPlanChange && !hasTaken && marks.length === 0) {
    errors.taken = 'Выберите хотя бы одно занятие';
  }
  if (form.status === 'moved' && (hasTaken || errors.taken)) {
    const isSameMove = previous?.movedTo?.date === form.moveDate;
    const moveError = isSameMove ? undefined : getMoveError(goal, entries, date, form.moveDate);
    if (!form.moveDate) errors.moveDate = 'Выберите дату';
    else if (moveError) errors.moveDate = moveError;
    if (goal.kind === 'schedule' && !isValidTime(form.moveTime)) {
      errors.moveTime = 'Введите время';
    }
    entry.movedTo = getMovedTo(goal, form.moveDate, form.moveTime);
  }
  return Object.keys(errors).length > 0 ? { errors } : { entry };
}

const WEEKDAYS_GENITIVE = [
  'понедельника',
  'вторника',
  'среды',
  'четверга',
  'пятницы',
  'субботы',
  'воскресенья',
];

/** «Вместо среды, 23 декабря» */
export function describeReplacement(date: ISODate): string {
  return `Вместо ${WEEKDAYS_GENITIVE[getWeekday(date) - 1]}, ${formatDate(date, 'd MMMM')}`;
}
