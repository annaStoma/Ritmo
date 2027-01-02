import { describe, expect, it } from 'vitest';
import { parseNumber } from '../../components/formatNumber';
import {
  makeDatesGoal,
  makeEntry,
  makeMove,
  makeRule,
  makeSavingsGoal,
  makeScheduleGoal,
  summerRule,
} from '../../domain/testing';
import type { DayEntry, Goal } from '../../domain/types';
import { changeGoalForm, COLORS, createGoalForm, editGoalForm, parseGoalForm, type GoalForm } from './goalForm';

const today = '2027-03-31';

const parse = (form: GoalForm, goal?: Goal, entries: DayEntry[] = []) =>
  parseGoalForm(form, { id: 'goal', goal, entries, today, createId: () => 'new' });

describe('форма цели', () => {
  it('новая цель берёт свободный цвет', () => {
    expect(createGoalForm(['rose', 'orange'], today)).toMatchObject({ color: 'blue', kind: 'schedule' });
    expect(createGoalForm(COLORS.map(({ value }) => value), today).color).toBe('rose');
  });

  it('новая задача на весь год', () => {
    const form = { ...createGoalForm([], today), name: 'Тело' };
    expect(parse(form).goal).toMatchObject({ start: '2027-01-01', end: '2027-12-31', rules: [] });
  });

  it('без изменений сохраняет цель как была', () => {
    const goals: Goal[] = [
      makeSavingsGoal({ targetAmount: 1234567.5, description: 'Запас' }),
      makeScheduleGoal({ rules: [summerRule], priority: 'asap' }),
    ];
    for (const goal of goals) expect(parse(editGoalForm(goal), goal)).toEqual({ goal, errors: null });
  });

  it('у новой цели важность средняя, а у старой её нет, пока не выбрали', () => {
    expect(createGoalForm([], today).priority).toBe('medium');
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

  it('конец считается от начала, пока не выбрали свои даты', () => {
    const year = createGoalForm([], today);
    const half = changeGoalForm(year, { preset: 'halfYear' });
    expect(half).toMatchObject({ start: '2027-01-01', end: '2027-06-30' });
    expect(changeGoalForm(half, { start: '2027-03-01' }).end).toBe('2027-08-31');
    const custom = changeGoalForm(half, { end: '2027-07-15' });
    expect(custom.preset).toBe('custom');
    expect(changeGoalForm(custom, { start: '2027-03-01' }).end).toBe('2027-07-15');
  });

  it('новые даты меняют и расписание, но не оставляют отметок за сроком', () => {
    const goal = makeScheduleGoal();
    const form = changeGoalForm(editGoalForm(goal), { end: '2027-11-30' });
    expect(parse(form, goal).goal).toEqual({
      ...goal,
      end: '2027-11-30',
      rules: [makeRule({ to: '2027-11-30' })],
    });
    expect(parse(form, goal, [makeEntry('2027-12-01')]).errors).toEqual({
      end: 'За этими датами есть отметки',
    });
    expect(parse(changeGoalForm(form, { end: '2026-12-01' }), goal).errors?.end).toBe('Конец раньше начала');
  });

  it('показывает все ошибки сразу', () => {
    const form = createGoalForm([], today);
    expect(Object.keys(parse(form).errors ?? {})).toEqual(['name']);
    expect(Object.keys(parse({ ...form, kind: 'savings', dayOfMonth: '32' }).errors ?? {})).toEqual([
      'name',
      'targetAmount',
      'monthlyAmount',
      'dayOfMonth',
    ]);
  });
});

describe('форма дела по датам', () => {
  const make = (...dates: [string, string?][]): GoalForm => ({
    ...createGoalForm([], today),
    kind: 'dates',
    name: 'Ботокс',
    dates: dates.map(([date, time = ''], index) => ({ id: String(index), date, time })),
  });

  it('сохраняет даты по порядку, а срок это их годы', () => {
    expect(parse(make(['2028-02-10', '14:00'], ['2027-08-12'])).goal).toMatchObject({
      start: '2027-01-01',
      end: '2028-12-31',
      dates: [
        { date: '2027-08-12', time: 'allDay' },
        { date: '2028-02-10', time: '14:00' },
      ],
    });
  });

  it('без изменений остаётся как было', () => {
    const goal = makeDatesGoal();
    expect(parse(editGoalForm(goal), goal)).toEqual({ goal, errors: null });
  });

  it('находит пустые, повторные и занятые переносом даты', () => {
    expect(parse(make([''])).errors?.dates).toBe('Проверьте даты');
    expect(parse(make(['2027-08-12'], ['2027-08-12'])).errors?.dates).toBe('Даты повторяются');
    const goal = makeDatesGoal();
    const move = makeMove('2027-08-12', '2027-09-02');
    const form = editGoalForm(goal);
    const busy = { ...form, dates: [...form.dates, { id: 'new', date: '2027-09-02', time: '' }] };
    expect(parse(busy, goal, [move]).errors?.dates).toContain('2 сентября');
  });

  it('срок не теряет отмеченные дни', () => {
    const goal = makeDatesGoal({ end: '2028-12-31' });
    const entries = [makeEntry('2028-01-05')];
    expect(parse(editGoalForm(goal), goal, entries).goal?.end).toBe('2028-12-31');
  });
});

it('читает числа с пробелами и запятой', () => {
  expect(parseNumber(' 6\u00a0000,50 ')).toBe(6000.5);
  expect(parseNumber('-3')).toBe(-3);
  expect(['', '1,2,3', '5 кг', '1e5'].map(parseNumber)).toEqual([null, null, null, null]);
});
