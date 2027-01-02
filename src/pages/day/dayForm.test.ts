import { describe, expect, it } from 'vitest';
import { getGoalDays } from '../../domain/days';
import { ALL_DAY } from '../../domain/rules';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal } from '../../domain/testing';
import type { DayEntry, Goal } from '../../domain/types';
import { createDayForm, describeOtherPlans, describeReplacement, getRatedActivities, getStatusOptions, parseDayForm, type DayForm, type ItemForm } from './dayForm';

const today = '2027-03-31';
const goal = makeScheduleGoal();
const savings = makeSavingsGoal();

function getDay(date: string, entries: DayEntry[] = [], item: Goal = goal) {
  const day = getGoalDays(item, entries, today).find((other) => other.date === date);
  if (!day) throw new Error(date);
  return day;
}

function submit(date: string, patch: Partial<DayForm>, entries: DayEntry[] = [], item: Goal = goal) {
  const form = { ...createDayForm(item, getDay(date, entries, item), today), ...patch };
  return parseDayForm(form, { goal: item, date, entries, id: 'id' });
}

describe('начальные значения', () => {
  it('у занятия ничего не выбрано, а взнос предлагает подтвердить', () => {
    expect(createDayForm(savings, getDay(today, [], savings), today).status).toBe('done');
    expect(createDayForm(goal, getDay(today), today)).toMatchObject({
      status: null,
      quality: null,
      moveTime: '19:00',
    });
  });

  it('в будущем тоже ничего не выбрано', () => {
    expect(createDayForm(goal, getDay('2027-04-02'), today).status).toBeNull();
  });

  it('открывает прежнюю отметку', () => {
    const entry = makeEntry('2027-03-29', { quality: 'bad', comment: 'Колено' });
    expect(createDayForm(goal, getDay('2027-03-29', [entry]), today)).toMatchObject({
      quality: 'bad',
      comment: 'Колено',
    });
  });

  it('оставляет стоящую отметку в списке, даже если плана на день уже нет', () => {
    const entry = makeEntry('2027-04-01', { status: 'excused' });
    expect(getStatusOptions(getDay('2027-04-01', [entry]), today)).toEqual(['excused']);
    expect(getStatusOptions(getDay('2027-04-01'), today)).toEqual([]);
  });
});

describe('занятие вне плана', () => {
  const date = '2027-03-30';
  const parse = (patch: Partial<DayForm>, missed: string[]) => {
    const form = { ...createDayForm(goal, getDay(date), today), ...patch };
    return parseDayForm(form, { goal, date, entries: [], id: 'id', missed });
  };

  it('спрашивает, вместо чего оно, только если на неделе есть пропуск', () => {
    const done = { status: 'done', quality: 'good' } as const;
    expect(parse(done, []).errors).toBeUndefined();
    expect(parse(done, ['2027-03-29']).errors).toEqual({ replaces: 'Выберите один из вариантов' });
    expect(parse({ ...done, replaces: 'extra' }, ['2027-03-29']).errors).toBeUndefined();
    expect(parse({ ...done, replaces: '2027-03-29' }, ['2027-03-29']).errors).toBeUndefined();
  });

  it('называет день', () => {
    expect(describeReplacement('2026-12-23')).toBe('Вместо среды, 23 декабря');
    expect(describeReplacement('2026-12-27')).toBe('Вместо воскресенья, 27 декабря');
  });
});

describe('сохранение', () => {
  it('без выбора не сохраняется', () => {
    const errors = { status: 'Выберите один из вариантов' };
    expect(submit(today, {}).errors).toEqual(errors);
    expect(submit(today, { status: 'done' }).errors).toEqual(errors);
  });

  it('берёт только поля выбранного состояния', () => {
    expect(submit(today, { status: 'done', quality: 'good', comment: ' Легко ' })).toEqual({
      entry: {
        id: 'id',
        goalId: 'goal',
        date: today,
        status: 'done',
        quality: 'good',
        comment: 'Легко',
      },
    });
    expect(submit(today, { quality: 'good', status: 'missed' })).toEqual({
      entry: { id: 'id', goalId: 'goal', date: today, status: 'missed' },
    });
  });

  it('проверяет новый день переноса', () => {
    const move = (moveDate: string, moveTime = '09:30') =>
      submit(today, { status: 'moved', moveDate, moveTime });
    expect(move('2027-04-01')).toMatchObject({ entry: { movedTo: { date: '2027-04-01', time: '09:30' } } });
    expect(move('').errors).toEqual({ moveDate: 'Выберите дату' });
    expect(move('2027-04-02').errors?.moveDate).toContain('уже занят');
    expect(move('2028-01-01').errors?.moveDate).toContain('срока задачи');
    expect(move('2027-04-01', '').errors).toEqual({ moveTime: 'Введите время' });
  });

  it('дело на весь день переносится тоже на весь день', () => {
    const allDay = makeScheduleGoal({ rules: [makeRule({ time: ALL_DAY })] });
    expect(submit(today, { status: 'moved', moveDate: '2027-04-01' }, [], allDay)).toMatchObject({
      entry: { movedTo: { date: '2027-04-01', time: ALL_DAY } },
    });
  });

  it('даёт изменить дату уже сделанного переноса', () => {
    const entries = [makeMove(today, '2027-04-01')];
    expect(submit(today, { moveDate: '2027-04-03' }, entries)).toMatchObject({
      entry: { movedTo: { date: '2027-04-03', time: '10:00' } },
    });
  });

  it('у взноса вместо оценки сумма, а у переноса нет времени', () => {
    expect(submit(today, { amount: '450,5' }, [], savings)).toMatchObject({ entry: { amount: 450.5 } });
    expect(submit(today, { amount: '0' }, [], savings).errors).toHaveProperty('amount');
    expect(submit(today, { status: 'moved', moveDate: '2027-04-05' }, [], savings)).toMatchObject({
      entry: { movedTo: { date: '2027-04-05', time: '00:00' } },
    });
  });
});

it('предупреждает о других целях на новый день', () => {
  const guitar = makeScheduleGoal({ id: 'guitar', name: 'Гитара' });
  const describeMove = (moveDate: string, moveTime: string) =>
    describeOtherPlans([goal, guitar], [], goal.id, { moveDate, moveTime });
  expect(describeMove('2027-04-02', '10:00')).toBe('В этот день ещё: «Гитара», 19:00');
  expect(describeMove('2027-04-02', '19:00')).toBe('На это же время запланировано: «Гитара»');
  expect(describeMove('2027-04-03', '19:00')).toBeUndefined();
  expect(describeMove('', '19:00')).toBeUndefined();
});

describe('несколько занятий в день', () => {
  const both = makeScheduleGoal({
    rules: [
      makeRule({ id: 'strength', name: 'Силовая', time: '08:00' }),
      makeRule({ id: 'cardio', name: 'Кардио' }),
    ],
  });
  const parse = (choices: Record<string, ItemForm['choice']>, missed: string[] = []) => {
    const day = getDay(today, [], both);
    const activities = getRatedActivities(both, [], day, today);
    const form = { ...createDayForm(both, day, today, activities), replaces: 'extra' };
    for (const [id, choice] of Object.entries(choices)) form.items[id] = { ...form.items[id]!, choice };
    return parseDayForm(form, { goal: both, date: today, entries: [], id: 'id', activities, missed });
  };

  it('сохраняет отдельные отметки, можно не все', () => {
    expect(parse({ strength: 'medium' })).toEqual({
      entry: {
        id: 'id',
        goalId: 'goal',
        date: today,
        status: 'done',
        activities: [{ id: 'strength', name: 'Силовая', time: '08:00', mark: 'medium' }],
      },
    });
    expect(parse({ strength: 'missed', cardio: 'missed' })).toMatchObject({ entry: { status: 'missed' } });
    expect(parse({}).errors).toHaveProperty('status');
  });

  it('вместо пропуска нужно хотя бы одно сделанное', () => {
    expect(parse({ strength: 'missed' }, ['2027-03-29']).errors).toHaveProperty('status');
  });

  it('у перенесённого дня и у дня с заменой занятия берёт из плана', () => {
    const move = makeMove(today, '2027-04-01');
    const names = (date: string, entries: DayEntry[], replaced?: string) =>
      getRatedActivities(both, entries, getDay(date, entries, both), today, replaced).map(({ id }) => id);
    expect(names(today, [move])).toEqual(['strength', 'cardio']);
    expect(names('2027-03-30', [])).toEqual([]);
    expect(names('2027-03-30', [], '2027-03-29')).toEqual(['strength', 'cardio']);
  });
});
