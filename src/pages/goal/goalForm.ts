import { formatNumber, parseNumber } from '../../components/formatNumber';
import { fitGoal } from '../../domain/goals';
import type { Goal, GoalColor, ISODate, Period, Priority } from '../../domain/types';

export interface GoalForm {
  kind: Goal['kind'];
  name: string;
  description: string;
  color: GoalColor;
  /** null у старых целей, пока важность не выбрали */
  priority: Priority | null;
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
  targetAmount: '',
  currency: '€',
  monthlyAmount: '',
  dayOfMonth: '1',
};

/** Новая цель: цвет первый из ещё не занятых. */
export function createGoalForm(usedColors: GoalColor[]): GoalForm {
  const free = COLORS.find(({ value }) => !usedColors.includes(value));
  return { ...EMPTY_FORM, color: free?.value ?? 'rose' };
}

export function editGoalForm(goal: Goal): GoalForm {
  const { kind, name, description = '', color, priority = null } = goal;
  const common = { ...EMPTY_FORM, kind, name, description, color, priority };
  if (goal.kind === 'schedule') return common;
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
  period: Period;
  /** Цель, которую меняют. Нет, если цель новая */
  goal?: Goal;
  today: ISODate;
  createId: () => string;
}

type ParseResult = { goal: Goal; errors: null } | { goal: null; errors: GoalFormErrors };

function parsePositive(text: string): number | null {
  const value = parseNumber(text);
  return value !== null && value > 0 ? value : null;
}

export function parseGoalForm(form: GoalForm, context: ParseContext): ParseResult {
  const { id, period, goal: current, today, createId } = context;
  const errors: GoalFormErrors = {};
  if (!form.name.trim()) errors.name = 'Введите название';

  const description = form.description.trim();
  const common = {
    id,
    periodId: period.id,
    name: form.name.trim(),
    ...(description && { description }),
    color: form.color,
    ...(form.priority && { priority: form.priority }),
    start: current?.start ?? period.start,
    end: current?.end ?? period.end,
  };
  const finish = (goal: Goal): ParseResult =>
    Object.keys(errors).length > 0
      ? { goal: null, errors }
      : { goal: fitGoal(goal, period, today, createId), errors: null };

  if (form.kind === 'schedule') {
    const rules = current?.kind === 'schedule' ? current.rules : [];
    return finish({ ...common, kind: 'schedule', rules });
  }

  const targetAmount = parsePositive(form.targetAmount);
  const monthlyAmount = parsePositive(form.monthlyAmount);
  const dayOfMonth = parseNumber(form.dayOfMonth);
  const isDayValid =
    dayOfMonth !== null && Number.isInteger(dayOfMonth) && dayOfMonth >= 1 && dayOfMonth <= 31;
  if (targetAmount === null) errors.targetAmount = 'Введите сумму больше нуля';
  if (monthlyAmount === null) errors.monthlyAmount = 'Введите сумму больше нуля';
  if (!isDayValid) errors.dayOfMonth = 'Число от 1 до 31';
  return finish({
    ...common,
    kind: 'savings',
    currency: form.currency,
    targetAmount: targetAmount ?? 0,
    monthlyAmount: monthlyAmount ?? 0,
    dayOfMonth: dayOfMonth ?? 1,
  });
}
