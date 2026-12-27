import { fromISODate, toISODate } from '../domain/dates';
import type { AppData } from '../domain/types';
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
const time = test((value) => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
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

const period = ordered(object({ id: string, name: string, start: date, end: date }), 'start', 'end');

const rule = ordered(
  object({
    id: string,
    type: oneOf('base', 'override'),
    name: string,
    weekdays: array(integer(1, 7)),
    time,
    durationMin: integer(1, 24 * 60),
    from: date,
    to: date,
  }),
  'from',
  'to',
);

const goalFields = {
  id: string,
  periodId: string,
  name: string,
  title: string,
  description: optional(string),
  color: oneOf('orange', 'green', 'blue', 'purple'),
  start: date,
  end: date,
};

const scheduleGoal = object({
  ...goalFields,
  activity: string,
  rules: array(rule),
  result: optional(object({ label: string, unit: string, startValue: number, targetValue: number })),
  measurements: array(object({ date, value: number })),
});

const savingsGoal = object({
  ...goalFields,
  currency: string,
  targetAmount: number,
  monthlyAmount: number,
  dayOfMonth: integer(1, 31),
});

const goal = ordered(
  (value, path) => {
    object({ kind: oneOf('schedule', 'savings') })(value, path);
    const { kind } = value as { kind: string };
    (kind === 'schedule' ? scheduleGoal : savingsGoal)(value, path);
  },
  'start',
  'end',
);

const entryFields = object({
  id: string,
  goalId: string,
  date,
  status: oneOf('done', 'missed', 'moved', 'excused'),
  quality: optional(oneOf('bad', 'medium', 'good')),
  minutes: optional(number),
  amount: optional(number),
  movedTo: optional(object({ date, time })),
  comment: optional(string),
});

const entry: Check = (value, path) => {
  entryFields(value, path);
  const { status, movedTo } = value as { status: string; movedTo?: unknown };
  if (status === 'moved' && !movedTo) throw new CheckError(`${path}.movedTo`);
};

const appData = object({ periods: array(period), goals: array(goal), entries: array(entry) });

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
  if (value.version !== 1) {
    throw new CorruptedDataError('Эта версия данных не поддерживается.', raw);
  }
  try {
    appData(value, '');
  } catch (error) {
    if (!(error instanceof CheckError)) throw error;
    throw new CorruptedDataError(`Неверное значение в поле ${error.message}.`, raw);
  }
  return value as unknown as AppData;
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data, null, 2);
}
