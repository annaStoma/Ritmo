import { describe, expect, it } from 'vitest';
import { parseNumber } from '../../components/formatNumber';
import { makeEntry, makeSavingsGoal, makeScheduleGoal, summerRule } from '../../domain/testing';
import type { Goal } from '../../domain/types';
import { createGoalForm, editGoalForm, parseGoalForm, type GoalForm } from './goalForm';

const period = { start: '2027-01-01', end: '2027-12-31' };

function parse(form: GoalForm, goal?: Goal, entries = [makeEntry('2027-01-01')]) {
  return parseGoalForm(form, {
    id: 'goal',
    newRuleId: 'new',
    periodId: 'period',
    period,
    goal,
    entries,
    today: '2027-03-31',
  });
}

describe('форма цели', () => {
  it('новая цель берёт даты периода и свободный цвет', () => {
    const form = createGoalForm(period, ['orange', 'blue']);
    expect(form).toMatchObject({ ...period, color: 'green', kind: 'schedule' });
    expect(createGoalForm(period, ['orange', 'green', 'blue', 'purple']).color).toBe('orange');
  });

  it('без изменений сохраняет цель как была', () => {
    const goals: Goal[] = [
      makeSavingsGoal({ targetAmount: 1234567.5, description: 'Запас' }),
      makeScheduleGoal({ rules: [summerRule], measurements: [{ date: '2027-01-02', value: 71 }] }),
      makeScheduleGoal({ result: { label: 'Вес', unit: 'кг', startValue: 72.5, targetValue: 64 } }),
    ];
    for (const goal of goals) expect(parse(editGoalForm(goal), goal)).toEqual({ goal, errors: null });
  });

  it('показывает все ошибки сразу', () => {
    const form = createGoalForm(period, []);
    expect(Object.keys(parse(form).errors ?? {})).toEqual(['name', 'title', 'activity']);
    expect(Object.keys(parse({ ...form, kind: 'savings', dayOfMonth: '32' }).errors ?? {})).toEqual([
      'name',
      'title',
      'targetAmount',
      'monthlyAmount',
      'dayOfMonth',
    ]);
  });

  it('результат можно не заполнять, но нельзя заполнить наполовину', () => {
    const form = editGoalForm(makeScheduleGoal());
    expect(parse(form).goal).not.toHaveProperty('result');
    expect(parse({ ...form, resultLabel: 'Вес' }).errors).toEqual({
      resultStart: 'Введите число',
      resultTarget: 'Введите число',
    });
    const same = { ...form, resultLabel: 'Вес', resultStart: '70', resultTarget: '70,0' };
    expect(parse(same).errors).toHaveProperty('resultTarget');
  });

  it('не даёт выйти за период и оставить отметки за сроком', () => {
    const goal = makeScheduleGoal();
    const form = editGoalForm(goal);
    expect(parse({ ...form, end: '2028-01-01' }, goal).errors).toEqual({ end: 'Дата вне периода' });
    expect(parse({ ...form, start: '2027-02-01' }, goal).errors?.start).toMatch('1 отметка');
    expect(parse({ ...form, start: '2027-02-01' }, goal, []).goal).toMatchObject({
      rules: [{ from: '2027-02-01' }],
    });
  });
});

it('читает числа с пробелами и запятой', () => {
  expect(parseNumber(' 6\u00a0000,50 ')).toBe(6000.5);
  expect(parseNumber('-3')).toBe(-3);
  expect(['', '1,2,3', '5 кг', '1e5'].map(parseNumber)).toEqual([null, null, null, null]);
});
