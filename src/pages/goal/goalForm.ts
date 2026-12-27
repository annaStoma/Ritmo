import { formatNumber, parseNumber } from '../../components/formatNumber';
import { plural } from '../../components/plural';
import type { DateRange } from '../../domain/dates';
import { fitRules, getEntriesOutside, validateGoalDates } from '../../domain/goals';
import type { DayEntry, Goal, GoalColor, ISODate, ScheduleGoal } from '../../domain/types';

export interface GoalForm {
  kind: Goal['kind'];
  name: string;
  title: string;
  description: string;
  color: GoalColor;
  start: ISODate;
  end: ISODate;
  activity: string;
  resultLabel: string;
  resultUnit: string;
  resultStart: string;
  resultTarget: string;
  targetAmount: string;
  currency: string;
  monthlyAmount: string;
  dayOfMonth: string;
}

export type GoalFormErrors = Partial<Record<keyof GoalForm, string>>;

const COLORS: GoalColor[] = ['orange', 'green', 'blue', 'purple'];

const EMPTY_FORM = {
  kind: 'schedule' as const,
  name: '',
  title: '',
  description: '',
  activity: '',
  resultLabel: '',
  resultUnit: '',
  resultStart: '',
  resultTarget: '',
  targetAmount: '',
  currency: '€',
  monthlyAmount: '',
  dayOfMonth: '1',
};

/** Новая цель: даты как у периода, цвет первый из ещё не занятых. */
export function createGoalForm(period: DateRange, usedColors: GoalColor[]): GoalForm {
  const color = COLORS.find((item) => !usedColors.includes(item)) ?? 'orange';
  return { ...EMPTY_FORM, color, start: period.start, end: period.end };
}

export function editGoalForm(goal: Goal): GoalForm {
  const { kind, name, title, description = '', color, start, end } = goal;
  const common = { ...EMPTY_FORM, kind, name, title, description, color, start, end };
  if (goal.kind === 'savings') {
    return {
      ...common,
      targetAmount: formatNumber(goal.targetAmount),
      currency: goal.currency,
      monthlyAmount: formatNumber(goal.monthlyAmount),
      dayOfMonth: String(goal.dayOfMonth),
    };
  }
  return {
    ...common,
    activity: goal.activity,
    resultLabel: goal.result?.label ?? '',
    resultUnit: goal.result?.unit ?? '',
    resultStart: goal.result ? formatNumber(goal.result.startValue) : '',
    resultTarget: goal.result ? formatNumber(goal.result.targetValue) : '',
  };
}

interface ParseContext {
  id: string;
  newRuleId: string;
  periodId: string;
  period: DateRange;
  /** Цель, которую меняют. Нет, если цель новая */
  goal?: Goal;
  entries: DayEntry[];
  today: ISODate;
}

type ParseResult = { goal: Goal; errors: null } | { goal: null; errors: GoalFormErrors };

function getDateErrors(form: GoalForm, { period, goal, entries }: ParseContext): GoalFormErrors {
  const error = validateGoalDates(form, period);
  if (error === 'badStart') return { start: 'Проверьте дату' };
  if (error === 'badEnd') return { end: 'Проверьте дату' };
  if (error === 'endBeforeStart') return { end: 'Конец раньше начала' };
  if (error === 'outsidePeriod') {
    return form.start < period.start || form.start > period.end
      ? { start: 'Дата вне периода' }
      : { end: 'Дата вне периода' };
  }
  const outside = goal ? getEntriesOutside(entries, goal.id, form) : [];
  if (outside.length === 0) return {};
  const message = `За этими датами ${plural(outside.length, 'отметка', 'отметки', 'отметок')}. Сначала удалите их или верните срок.`;
  return outside.some(({ date }) => date < form.start) ? { start: message } : { end: message };
}

function parseResult(form: GoalForm, errors: GoalFormErrors): ScheduleGoal['result'] {
  const label = form.resultLabel.trim();
  const unit = form.resultUnit.trim();
  if (![label, unit, form.resultStart.trim(), form.resultTarget.trim()].some(Boolean)) return undefined;

  const startValue = parseNumber(form.resultStart);
  const targetValue = parseNumber(form.resultTarget);
  if (!label) errors.resultLabel = 'Введите, что измеряете';
  if (startValue === null) errors.resultStart = 'Введите число';
  if (targetValue === null) errors.resultTarget = 'Введите число';
  else if (targetValue === startValue) errors.resultTarget = 'Совпадает со стартом';
  if (startValue === null || targetValue === null) return undefined;
  return { label, unit, startValue, targetValue };
}

function parsePositive(text: string): number | null {
  const value = parseNumber(text);
  return value !== null && value > 0 ? value : null;
}

export function parseGoalForm(form: GoalForm, context: ParseContext): ParseResult {
  const { id, periodId, goal: current, today, newRuleId } = context;
  const errors = getDateErrors(form, context);
  if (!form.name.trim()) errors.name = 'Введите название';
  if (!form.title.trim()) errors.title = 'Введите формулировку';

  const description = form.description.trim();
  const common = {
    id,
    periodId,
    name: form.name.trim(),
    title: form.title.trim(),
    ...(description && { description }),
    color: form.color,
    start: form.start,
    end: form.end,
  };
  const finish = (goal: Goal): ParseResult =>
    Object.keys(errors).length > 0 ? { goal: null, errors } : { goal, errors: null };

  if (form.kind === 'schedule') {
    const previous = current?.kind === 'schedule' ? current : null;
    if (!form.activity.trim()) errors.activity = 'Введите занятие';
    const result = parseResult(form, errors);
    return finish({
      ...common,
      kind: 'schedule',
      activity: form.activity.trim(),
      rules: previous ? fitRules(previous.rules, previous, form, today, newRuleId) : [],
      ...(result && { result }),
      measurements: previous?.measurements ?? [],
    });
  }

  const targetAmount = parsePositive(form.targetAmount);
  const monthlyAmount = parsePositive(form.monthlyAmount);
  const dayOfMonth = parseNumber(form.dayOfMonth);
  const isDayValid =
    dayOfMonth !== null && Number.isInteger(dayOfMonth) && dayOfMonth >= 1 && dayOfMonth <= 31;
  if (targetAmount === null) errors.targetAmount = 'Введите сумму больше нуля';
  if (monthlyAmount === null) errors.monthlyAmount = 'Введите сумму больше нуля';
  if (!isDayValid) errors.dayOfMonth = 'Число от 1 до 31';
  if (!form.currency.trim()) errors.currency = 'Введите валюту';
  return finish({
    ...common,
    kind: 'savings',
    currency: form.currency.trim(),
    targetAmount: targetAmount ?? 0,
    monthlyAmount: monthlyAmount ?? 0,
    dayOfMonth: dayOfMonth ?? 1,
  });
}
