import { formatDate } from '../../components/formatDate';
import { formatNumber, parseNumber } from '../../components/formatNumber';
import { changeDayOfMonth } from '../../domain/contributions';
import type { DateRange } from '../../domain/dates';
import { fitGoal, getEntriesOutside } from '../../domain/goals';
import { ALL_DAY } from '../../domain/rules';
import {
  getDefaultStart,
  getPresetEnd,
  getYearsTerm,
  validateTerm,
  type TermPreset,
} from '../../domain/term';
import type { DayEntry, Goal, GoalColor, ISODate, Priority, SavingsGoal } from '../../domain/types';

/** Строка с датой дела */
export interface DateRow {
  id: string;
  date: ISODate;
  /** Пусто, если дело на весь день */
  time: string;
}

export interface GoalForm {
  kind: Goal['kind'];
  name: string;
  description: string;
  color: GoalColor;
  /** null у старых целей, пока важность не выбрали */
  priority: Priority | null;
  preset: TermPreset;
  start: ISODate;
  end: ISODate;
  /** Только для дел по датам */
  dates: DateRow[];
  targetAmount: string;
  currency: string;
  monthlyAmount: string;
  dayOfMonth: string;
}

export type GoalFormErrors = Partial<Record<keyof GoalForm, string>>;

export const COLORS: { value: GoalColor; label: string }[] = [
  { value: 'rose', label: 'Пудровый' },
  { value: 'blue', label: 'Голубой' },
  { value: 'orange', label: 'Оранжевый' },
  { value: 'green', label: 'Мятный' },
  { value: 'purple', label: 'Сиреневый' },
];

const EMPTY_FORM = {
  kind: 'schedule' as const,
  name: '',
  description: '',
  priority: 'medium' as const,
  dates: [{ id: 'first', date: '', time: '' }],
  targetAmount: '',
  currency: '€',
  monthlyAmount: '',
  dayOfMonth: '1',
};

function findPreset({ start, end }: DateRange): TermPreset {
  const presets = ['year', 'halfYear', 'quarter'] as const;
  return presets.find((preset) => getPresetEnd(preset, start) === end) ?? 'custom';
}

/** Меняет форму. Пока длительность готовая, конец считается от начала. */
export function changeGoalForm(form: GoalForm, patch: Partial<GoalForm>): GoalForm {
  const next = { ...form, ...patch };
  if (patch.end !== undefined) return { ...next, preset: 'custom' };
  const isTermChanged = patch.preset !== undefined || patch.start !== undefined;
  if (!isTermChanged || next.preset === 'custom' || !next.start) return next;
  return { ...next, end: getPresetEnd(next.preset, next.start) };
}

/** Новая задача: на весь год, цвет первый из ещё не занятых. */
export function createGoalForm(usedColors: GoalColor[], today: ISODate): GoalForm {
  const free = COLORS.find(({ value }) => !usedColors.includes(value));
  const start = getDefaultStart(today);
  return {
    ...EMPTY_FORM,
    color: free?.value ?? 'rose',
    preset: 'year',
    start,
    end: getPresetEnd('year', start),
  };
}

export function editGoalForm(goal: Goal): GoalForm {
  const { kind, name, description = '', color, priority = null, start, end } = goal;
  const common = {
    ...EMPTY_FORM,
    kind,
    name,
    description,
    color,
    priority,
    preset: findPreset(goal),
    start,
    end,
  };
  if (goal.kind === 'schedule') return common;
  if (goal.kind === 'dates') {
    const dates = goal.dates.map(({ date, time }) => ({
      id: date,
      date,
      time: time === ALL_DAY ? '' : time,
    }));
    return { ...common, dates };
  }
  return {
    ...common,
    targetAmount: formatNumber(goal.targetAmount),
    currency: goal.currency,
    monthlyAmount: formatNumber(goal.monthlyAmount),
    dayOfMonth: String(goal.dayOfMonth),
  };
}

interface ParseContext {
  id: string;
  /** Цель, которую меняют. Нет, если цель новая */
  goal?: Goal;
  entries: DayEntry[];
  today: ISODate;
  createId: () => string;
}

type ParseResult = { goal: Goal; errors: null } | { goal: null; errors: GoalFormErrors };

function parsePositive(text: string): number | null {
  const value = parseNumber(text);
  return value !== null && value > 0 ? value : null;
}

/** Сколько отметок останется за новыми датами задачи. */
export const countOutside = (goal: Goal, entries: DayEntry[], term: DateRange) =>
  getEntriesOutside(entries, new Set([goal.id]), term).length;

/** Отметка на этой дате. Пока она есть, дату не изменить: иначе отметка потеряет своё дело. */
export const findDateEntry = (goal: Goal | undefined, entries: DayEntry[], date: ISODate) =>
  entries.find((entry) => entry.goalId === goal?.id && entry.date === date);

function getDatesError(rows: DateRow[], moved: ISODate[]): string | undefined {
  const dates = rows.map(({ date }) => date);
  if (dates.length === 0) return 'Добавьте хотя бы одну дату';
  if (dates.some((date) => validateTerm({ start: date, end: date }))) return 'Проверьте даты';
  if (new Set(dates).size < dates.length) return 'Даты повторяются';
  const busy = dates.find((date) => moved.includes(date));
  return busy && `На ${formatDate(busy, 'd MMMM')} дело уже перенесено с другого дня`;
}

export function parseGoalForm(form: GoalForm, context: ParseContext): ParseResult {
  const { id, goal: current, entries, today, createId } = context;
  const errors: GoalFormErrors = {};
  if (!form.name.trim()) errors.name = 'Введите название';

  const isDates = form.kind === 'dates';
  const own = entries.filter((entry) => entry.goalId === current?.id);
  const moved = own.flatMap(({ movedTo }) => movedTo?.date ?? []);
  const datesError = isDates ? getDatesError(form.dates, moved) : undefined;
  if (datesError) errors.dates = datesError;
  const marked = own.map(({ date }) => date);

  const term =
    isDates && !datesError
      ? getYearsTerm([...form.dates.map(({ date }) => date), ...marked, ...moved])
      : { start: form.start, end: form.end };
  const termError = isDates ? null : validateTerm(term);
  if (termError === 'badStart') errors.start = 'Проверьте дату';
  else if (termError === 'badEnd') errors.end = 'Проверьте дату';
  else if (termError) errors.end = 'Конец раньше начала';
  else if (!isDates && current && countOutside(current, entries, term) > 0) {
    errors.end = 'За этими датами есть отметки';
  }

  const description = form.description.trim();
  const common = {
    id,
    name: form.name.trim(),
    ...(description && { description }),
    color: form.color,
    ...(form.priority && { priority: form.priority }),
    start: current?.start ?? term.start,
    end: current?.end ?? term.end,
  };
  const finish = (goal: Goal): ParseResult =>
    Object.keys(errors).length > 0
      ? { goal: null, errors }
      : { goal: fitGoal(goal, term, today, createId), errors: null };

  if (form.kind === 'schedule') {
    const rules = current?.kind === 'schedule' ? current.rules : [];
    return finish({ ...common, kind: 'schedule', rules });
  }

  if (form.kind === 'dates') {
    const dates = form.dates
      .map(({ date, time }) => ({ date, time: time || ALL_DAY }))
      .sort((a, b) => a.date.localeCompare(b.date));
    return finish({ ...common, kind: 'dates', dates });
  }

  const targetAmount = parsePositive(form.targetAmount);
  const monthlyAmount = parsePositive(form.monthlyAmount);
  const dayOfMonth = parseNumber(form.dayOfMonth);
  const isDayValid =
    dayOfMonth !== null && Number.isInteger(dayOfMonth) && dayOfMonth >= 1 && dayOfMonth <= 31;
  if (targetAmount === null) errors.targetAmount = 'Введите сумму больше нуля';
  if (monthlyAmount === null) errors.monthlyAmount = 'Введите сумму больше нуля';
  if (!isDayValid) errors.dayOfMonth = 'Число от 1 до 31';
  const day = isDayValid ? dayOfMonth : 1;
  const saved = current?.kind === 'savings' ? current : null;
  const goal: SavingsGoal = {
    ...common,
    kind: 'savings',
    currency: form.currency,
    targetAmount: targetAmount ?? 0,
    monthlyAmount: monthlyAmount ?? 0,
    dayOfMonth: saved?.dayOfMonth ?? day,
    // В уже начавшейся задаче прошлых взносов не было, и напоминать о них не нужно
    ...(!current && today > form.start && { plannedFrom: today }),
    ...(saved?.plannedFrom && { plannedFrom: saved.plannedFrom }),
    ...(saved?.previousDays && { previousDays: saved.previousDays }),
  };
  return finish(changeDayOfMonth(goal, day, entries, today));
}
