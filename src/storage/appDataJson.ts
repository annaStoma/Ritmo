import { fromISODate, toISODate } from '../domain/dates';
import { isValidTime } from '../domain/rules';
import type { AppData, DayEntry, Goal, GoalColor, ScheduleRule } from '../domain/types';
import { CorruptedDataError } from './DataStorage';

/** Бросает ошибку с путём до неверного поля, например goals[0].start. */
type Check = (value: unknown, path: string) => void;

class CheckError extends Error {}

function test(isValid: (value: unknown) => boolean): Check {
  return (value, path) => {
    if (!isValid(value)) throw new CheckError(path);
  };
}

function isDate(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = fromISODate(value);
  // Отсекает даты, которых нет в календаре: 2027-02-30
  return !Number.isNaN(date.getTime()) && toISODate(date) === value;
}

const string = test((value) => typeof value === 'string');
const number = test((value) => Number.isFinite(value));
const date = test(isDate);
const customColor = (value: unknown) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
const time = test((value) => typeof value === 'string' && isValidTime(value));
const integer = (min: number, max: number) =>
  test((value) => Number.isInteger(value) && Number(value) >= min && Number(value) <= max);
const oneOf = (...options: unknown[]) => test((value) => options.includes(value));
const optional =
  (check: Check): Check =>
  (value, path) => {
    if (value !== undefined) check(value, path);
  };
const array =
  (check: Check): Check =>
  (value, path) => {
    if (!Array.isArray(value)) throw new CheckError(path);
    value.forEach((item, index) => check(item, `${path}[${index}]`));
  };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function object(fields: Record<string, Check>): Check {
  return (value, path) => {
    if (!isRecord(value)) throw new CheckError(path);
    for (const [key, check] of Object.entries(fields)) {
      check(value[key], path ? `${path}.${key}` : key);
    }
  };
}

/** Даты уже проверены, поэтому их можно сравнивать как строки. */
const ordered =
  (check: Check, start: string, end: string): Check =>
  (value, path) => {
    check(value, path);
    const record = value as Record<string, string>;
    if ((record[start] ?? '') > (record[end] ?? '')) throw new CheckError(`${path}.${end}`);
  };

const rule = ordered(
  object({
    id: string,
    type: oneOf('base', 'override'),
    name: optional(string),
    weekdays: array(integer(1, 7)),
    time,
    from: date,
    to: date,
    isDefault: optional(oneOf(true, false)),
  }),
  'from',
  'to',
);

/** Цвета, которых больше нет, и чем их заменить */
const OLD_COLORS: Record<string, GoalColor> = { pink: 'rose', yellow: 'orange' };

const GOAL_COLORS: unknown[] = ['rose', 'blue', 'orange', 'green', 'purple', ...Object.keys(OLD_COLORS)];

const goalFields = {
  id: string,
  name: string,
  // Только в старых данных: upgradeAppData переносит формулировку в описание
  title: optional(string),
  description: optional(string),
  color: test((value) => customColor(value) || GOAL_COLORS.includes(value)),
  priority: optional(oneOf('low', 'medium', 'high', 'asap')),
  start: date,
  end: date,
};

const scheduleGoal = object({
  ...goalFields,
  rules: array(rule),
});

const previousDay = ordered(
  object({ start: date, end: date, dayOfMonth: integer(1, 31) }),
  'start',
  'end',
);

const savingsGoal = object({
  ...goalFields,
  currency: string,
  targetAmount: number,
  monthlyAmount: number,
  dayOfMonth: integer(1, 31),
  plannedFrom: optional(date),
  previousDays: optional(array(previousDay)),
});

const datesGoal = object({ ...goalFields, dates: array(object({ date, time })) });

const GOAL_CHECKS: Record<Goal['kind'], Check> = {
  schedule: scheduleGoal,
  savings: savingsGoal,
  dates: datesGoal,
};

const goal = ordered(
  (value, path) => {
    object({ kind: oneOf(...Object.keys(GOAL_CHECKS)) })(value, path);
    GOAL_CHECKS[(value as Goal).kind](value, path);
  },
  'start',
  'end',
);

const moveTarget = object({ date, time });

const entryFields = object({
  id: string,
  goalId: string,
  date,
  status: oneOf('done', 'missed', 'moved', 'excused'),
  quality: optional(oneOf('bad', 'medium', 'fine', 'good')),
  activities: optional(
    array(
      object({
        id: string,
        name: optional(string),
        time,
        mark: oneOf('missed', 'bad', 'medium', 'fine', 'good'),
        comment: optional(string),
      }),
    ),
  ),
  amount: optional(number),
  movedTo: optional(moveTarget),
  taken: optional(
    array(
      object({
        id: string,
        name: optional(string),
        time,
        movedTo: optional(moveTarget),
        comment: optional(string),
      }),
    ),
  ),
  comment: optional(string),
});

const entry: Check = (value, path) => {
  entryFields(value, path);
  const item = value as DayEntry;
  const isMoved = item.movedTo ?? item.taken?.some(({ movedTo }) => movedTo);
  if (item.status === 'moved' && !isMoved) throw new CheckError(`${path}.movedTo`);
};

// Лишние поля не мешают: в старых данных есть сроки, минуты и измерения
const appData = object({
  userName: optional(string),
  goals: array(goal),
  entries: array(entry),
});

/** Раньше так назывались правила, которым пользователь не дал своего названия */
const OLD_RULE_NAMES = ['Основное', 'Другие даты'];

const upgradeRule = (rule: ScheduleRule): ScheduleRule =>
  OLD_RULE_NAMES.includes(rule.name ?? '') ? { ...rule, name: undefined } : rule;

type OldGoal = Goal & { title?: string; periodId?: string };

function upgradeGoal({ title, ...goal }: OldGoal): Goal {
  const description = [title === goal.name ? '' : title, goal.description].filter(Boolean).join('\n');
  const upgraded: OldGoal = {
    ...goal,
    ...(goal.kind === 'schedule' && { rules: goal.rules.map(upgradeRule) }),
    ...(description && { description }),
    color: OLD_COLORS[goal.color] ?? goal.color,
  };
  delete upgraded.periodId;
  return upgraded;
}

/** Раньше перенос был один на все занятия дня, а теперь он свой у каждого. */
function upgradeEntry(entry: DayEntry): DayEntry {
  const { movedTo, taken, ...rest } = entry;
  if (!movedTo || !taken) return entry;
  return { ...rest, taken: taken.map((activity) => ({ movedTo, ...activity })) };
}

/**
 * Приводит данные прошлых версий к нынешнему виду. В версии 1 цели лежали в сроках (periods),
 * но даты были и у самих целей, поэтому сроки можно просто убрать.
 */
export function upgradeAppData(data: Omit<AppData, 'version'>): AppData {
  const { userName, goals, entries } = data;
  return {
    version: 2,
    ...(userName !== undefined && { userName }),
    goals: goals.map(upgradeGoal),
    entries: entries.map(upgradeEntry),
  };
}

export function parseAppData(raw: string): AppData {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw new CorruptedDataError('Файл не похож на JSON.', raw);
  }
  if (!isRecord(value) || !('version' in value)) {
    throw new CorruptedDataError('Это не данные Ritmo.', raw);
  }
  if (value.version !== 1 && value.version !== 2) {
    throw new CorruptedDataError('Эта версия данных не поддерживается.', raw);
  }
  try {
    appData(value, '');
  } catch (error) {
    if (!(error instanceof CheckError)) throw error;
    throw new CorruptedDataError(`Неверное значение в поле ${error.message}.`, raw);
  }
  return upgradeAppData(value as unknown as AppData);
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data, null, 2);
}
