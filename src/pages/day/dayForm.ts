import { formatDate } from '../../components/formatDate';
import { parseNumber } from '../../components/formatNumber';
import { getWeekday } from '../../domain/dates';
import { getAllowedStatuses, getGoalDays, type Day } from '../../domain/days';
import { getMovedTo } from '../../domain/entries';
import { getOtherPlans, validateMove, type MoveError } from '../../domain/moves';
import { createContentReader, findRule, type Activity } from '../../domain/plan';
import { ALL_DAY, isValidTime } from '../../domain/rules';
import type {
  ActivityMark,
  DayEntry,
  EntryStatus,
  Goal,
  ISODate,
  Mark,
  Quality,
  TakenActivity,
} from '../../domain/types';
import { formatTime } from '../goal/scheduleText';

export const EXTRA = 'extra';

/** Что выбрали для одного из нескольких занятий дня */
export interface ItemForm {
  /** null, пока ничего не выбрали */
  choice: Mark | 'moved' | 'excused' | null;
  moveDate: ISODate;
  moveTime: string;
  comment: string;
}

export type ItemErrors = Partial<Record<keyof ItemForm, string>>;

export interface DayForm {
  /** null, пока ничего не выбрали */
  status: EntryStatus | null;
  quality: Quality | null;
  /** Если занятий несколько: выбор по id занятия. status и остальные поля тогда не нужны */
  items: Record<string, ItemForm>;
  amount: string;
  moveDate: ISODate;
  moveTime: string;
  comment: string;
  /** Для занятия вне плана: EXTRA или дата дня, вместо которого оно было. null, пока не выбрали */
  replaces: string | null;
}

export type DayFormErrors = Partial<Record<Exclude<keyof DayForm, 'items'>, string>> & {
  items?: Record<string, ItemErrors>;
};

const MOVE_ERRORS: Record<MoveError, string> = {
  busy: 'Этот день уже занят этой задачей. Выберите другой.',
  planChanged:
    'План на этот день вы уже меняли. Откройте его и нажмите «Вернуть в план» или выберите другой.',
  outsideGoal: 'Выберите день в пределах срока задачи',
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
  if (replaced) {
    const source = getGoalDays(goal, entries, today).find(({ date }) => date === replaced);
    return (source?.activities ?? []).flatMap(({ id, name, time }) =>
      id && time ? [{ id, name, time }] : [],
    );
  }
  const { activities: marks, taken = [] } = day.entry ?? {};
  const planned = createContentReader(goal, entries)(day.date)?.activities ?? [];
  // План отмеченного дня мог измениться уже после отметки, тогда верим отметке
  const isSamePlan = marks?.every(({ id }) => planned.some((item) => item.id === id)) ?? true;
  const base: Activity[] = isSamePlan ? planned : (marks ?? []);
  // Перенесённого занятия в расписании могло уже не стать
  const gone = taken.filter(({ id }) => !base.some((item) => item.id === id));
  const all = [...base, ...gone].map(({ id, name, time }) => ({ id, name, time }));
  return all.length > 1 || marks || taken.length > 0 ? all : [];
}

/** Перенос занятия, который уже сохранён: свой или вместе со всем днём. */
export function getSavedMove(entry: DayEntry | null | undefined, id: string) {
  return entry?.taken ? entry.taken.find((item) => item.id === id)?.movedTo : entry?.movedTo;
}

/** Занятие перенесли, и новый день уже отмечен: перенос не изменить, пока та отметка есть. */
export function isItemLocked(day: Day, entries: DayEntry[], id: string): boolean {
  const target = getSavedMove(day.entry, id)?.date;
  return entries.some((item) => item.goalId === day.entry?.goalId && item.date === target);
}

/** Выбор для занятия, а пока его нет, пустой: время переноса то же, что в плане. */
export const getItemForm = (form: DayForm, { id, time }: Activity): ItemForm =>
  form.items[id] ?? { choice: null, moveDate: '', moveTime: time, comment: '' };

function createItem({ entry, activities }: Day, { id, time }: Activity): ItemForm {
  const taken = entry?.taken?.find((item) => item.id === id);
  const saved = entry?.activities?.find((item) => item.id === id);
  const move = getSavedMove(entry, id);
  const isWholeDay = entry && !entry.taken && !entry.activities;
  // Одна отметка на весь день относится к каждому занятию
  const mark = saved?.mark ?? activities.find((item) => item.id === id)?.mark ?? null;
  const isExcused = taken ?? (isWholeDay && entry.status === 'excused');
  return {
    choice: move ? 'moved' : isExcused ? 'excused' : mark,
    moveDate: move?.date ?? '',
    moveTime: move?.time ?? time,
    comment: (taken ?? saved)?.comment ?? '',
  };
}

export function createDayForm(
  goal: Goal,
  day: Day,
  today: ISODate,
  activities: Activity[] = [],
): DayForm {
  const { entry, planned } = day;
  const ruleTime = goal.kind === 'schedule' ? findRule(goal.rules, day.date)?.time : undefined;
  const amount = entry?.amount ?? (goal.kind === 'savings' ? goal.monthlyAmount : undefined);
  // Взнос обычно просто подтверждают, а у занятия нужно выбрать оценку
  const isContribution = goal.kind === 'savings' && getStatusOptions(day, today).includes('done');
  return {
    status: entry?.status ?? (isContribution ? 'done' : null),
    quality: entry?.quality ?? null,
    items: Object.fromEntries(activities.map((activity) => [activity.id, createItem(day, activity)])),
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

type ParseResult = { entry: DayEntry; errors?: undefined } | { errors: DayFormErrors };

const NOT_CHOSEN = 'Выберите один из вариантов';

function getMoveErrors(
  { moveDate, moveTime }: Pick<DayForm, 'moveDate' | 'moveTime'>,
  { goal, entries, date }: Context,
  savedDate: ISODate | undefined,
): { moveDate?: string; moveTime?: string } {
  const isSameMove = savedDate === moveDate;
  const dateError = moveDate
    ? isSameMove
      ? undefined
      : getMoveError(goal, entries, date, moveDate)
    : 'Выберите дату';
  const isTimeWrong = goal.kind !== 'savings' && !isValidTime(moveTime);
  return {
    ...(dateError && { moveDate: dateError }),
    ...(isTimeWrong && { moveTime: 'Введите время' }),
  };
}

/** Отметка дня, в котором несколько занятий: у каждого свой выбор, перенос и комментарий. */
function parseItems(form: DayForm, context: Context): ParseResult {
  const { goal, date, entries, id, missed = [], activities = [] } = context;
  const previous = entries.find((item) => item.goalId === goal.id && item.date === date);
  const errors: DayFormErrors = {};
  const itemErrors: Record<string, ItemErrors> = {};
  const marks: ActivityMark[] = [];
  const taken: TakenActivity[] = [];
  for (const activity of activities) {
    const item = getItemForm(form, activity);
    const { choice } = item;
    if (!choice) continue;
    const text = item.comment.trim();
    const comment = text ? { comment: text } : {};
    if (choice === 'moved') {
      const moveErrors = getMoveErrors(item, context, getSavedMove(previous, activity.id)?.date);
      if (Object.keys(moveErrors).length > 0) itemErrors[activity.id] = moveErrors;
      const movedTo = getMovedTo(goal, item.moveDate, item.moveTime);
      taken.push({ ...activity, movedTo, ...comment });
    } else if (choice === 'excused') {
      taken.push({ ...activity, ...comment });
    } else {
      marks.push({ ...activity, mark: choice, ...comment });
    }
  }
  if (marks.length + taken.length === 0) return { errors: { status: NOT_CHOSEN } };

  const getStatus = (): EntryStatus => {
    if (marks.length > 0) return marks.some(({ mark }) => mark !== 'missed') ? 'done' : 'missed';
    return taken.every(({ movedTo }) => movedTo) ? 'moved' : 'excused';
  };
  const status = getStatus();
  if (missed.length > 0) {
    if (status === 'missed') errors.status = 'Отметьте хотя бы одно сделанное занятие';
    if (!form.replaces) errors.replaces = NOT_CHOSEN;
  }
  if (Object.keys(itemErrors).length > 0) errors.items = itemErrors;
  if (Object.keys(errors).length > 0) return { errors };
  const comment = form.comment.trim();
  return {
    entry: {
      id,
      goalId: goal.id,
      date,
      status,
      ...(marks.length > 0 && { activities: marks }),
      ...(taken.length > 0 && { taken }),
      ...(comment && { comment }),
    },
  };
}

/** Проверяет форму. В отметку попадают только поля выбранного состояния. */
export function parseDayForm(form: DayForm, context: Context): ParseResult {
  const { goal, date, entries, id, missed = [], activities = [] } = context;
  if (activities.length > 0) return parseItems(form, context);

  const isUnrated = form.status === 'done' && goal.kind === 'schedule' && !form.quality;
  if (!form.status || isUnrated) return { errors: { status: NOT_CHOSEN } };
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
  if (form.status === 'done' && missed.length > 0 && !form.replaces) errors.replaces = NOT_CHOSEN;
  if (form.status === 'moved') {
    const previous = entries.find((item) => item.goalId === goal.id && item.date === date);
    Object.assign(errors, getMoveErrors(form, context, previous?.movedTo?.date));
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
