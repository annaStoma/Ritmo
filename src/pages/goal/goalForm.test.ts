import { describe, expect, it } from 'vitest';
import { parseNumber } from '../../components/formatNumber';
import { makeEntry, makeRule, makeSavingsGoal, makeScheduleGoal, summerRule } from '../../domain/testing';
import type { DayEntry, Goal } from '../../domain/types';
import { COLORS, createGoalForm, editGoalForm, parseGoalForm, type GoalForm } from './goalForm';

const period = { id: 'period', name: '2027 год', start: '2027-01-01', end: '2027-12-31' };

const parse = (form: GoalForm, goal?: Goal, entries: DayEntry[] = []) =>
  parseGoalForm(form, { id: 'goal', period, goal, entries, today: '2027-03-31', createId: () => 'new' });

describe('форма цели', () => {
  it('новая цель берёт свободный цвет', () => {
    expect(createGoalForm(['rose', 'orange'])).toMatchObject({ color: 'blue', kind: 'schedule' });
    expect(createGoalForm(COLORS.map(({ value }) => value)).color).toBe('rose');
  });

  it('новая цель берёт даты периода', () => {
    const form = { ...createGoalForm([]), name: 'Тело' };
    expect(parse(form).goal).toMatchObject({ start: period.start, end: period.end, rules: [] });
  });

  it('без изменений сохраняет цель как была', () => {
    const goals: Goal[] = [
      makeSavingsGoal({ targetAmount: 1234567.5, description: 'Запас' }),
      makeScheduleGoal({ rules: [summerRule], priority: 'asap' }),
    ];
    for (const goal of goals) expect(parse(editGoalForm(goal), goal)).toEqual({ goal, errors: null });
  });

  it('у новой цели важность средняя, а у старой её нет, пока не выбрали', () => {
    expect(createGoalForm([]).priority).toBe('medium');
    const old = makeScheduleGoal();
    expect(editGoalForm(old).priority).toBeNull();
    expect(parse({ ...editGoalForm(old), priority: 'high' }, old).goal?.priority).toBe('high');
  });

  it('день взноса меняется и после отметки, а прежний остаётся в прошедших месяцах', () => {
    const goal = makeSavingsGoal({ dayOfMonth: 3 });
    const form = { ...editGoalForm(goal), dayOfMonth: '15' };
    const changed = parse(form, goal, [makeEntry('2027-03-03', { amount: 500 })]).goal!;
    const previousDays = [{ start: '2027-01-01', end: '2027-03-31', dayOfMonth: 3 }];
    expect(changed).toEqual({ ...goal, dayOfMonth: 15, previousDays });
    // Другие правки историю не теряют
    expect(parse({ ...editGoalForm(changed), name: 'Море' }, changed).goal).toEqual({
      ...changed,
      name: 'Море',
    });
  });

  it('старую цель со своими датами продлевает на весь период', () => {
    const goal = makeScheduleGoal({ end: '2027-06-30', rules: [makeRule({ to: '2027-06-30' })] });
    expect(parse(editGoalForm(goal), goal).goal).toEqual(makeScheduleGoal());
  });

  it('показывает все ошибки сразу', () => {
    const form = createGoalForm([]);
    expect(Object.keys(parse(form).errors ?? {})).toEqual(['name']);
    expect(Object.keys(parse({ ...form, kind: 'savings', dayOfMonth: '32' }).errors ?? {})).toEqual([
      'name',
      'targetAmount',
      'monthlyAmount',
      'dayOfMonth',
    ]);
  });
});

it('читает числа с пробелами и запятой', () => {
  expect(parseNumber(' 6\u00a0000,50 ')).toBe(6000.5);
  expect(parseNumber('-3')).toBe(-3);
  expect(['', '1,2,3', '5 кг', '1e5'].map(parseNumber)).toEqual([null, null, null, null]);
});
