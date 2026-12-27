import { describe, expect, it } from 'vitest';
import { fitRules, getEntriesOutside, removeGoal, saveGoal, validateGoalDates } from './goals';
import { makeEntry, makeMove, makeRule, makeScheduleGoal, summerRule } from './testing';
import type { AppData } from './types';

const year = { start: '2027-01-01', end: '2027-12-31' };
const today = '2027-03-31';

it('цель не выходит за даты периода', () => {
  expect(validateGoalDates(year, year)).toBeNull();
  expect(validateGoalDates({ ...year, end: '2028-01-01' }, year)).toBe('outsidePeriod');
  expect(validateGoalDates({ start: '2027-02-02', end: '2027-02-01' }, year)).toBe('endBeforeStart');
});

it('находит отметки за новыми датами, включая перенос на такой день', () => {
  const inside = makeEntry('2027-02-01');
  const outside = makeEntry('2027-07-02');
  const move = makeMove('2027-06-30', '2027-07-03');
  const other = makeEntry('2027-08-01', { goalId: 'other' });
  const range = { start: '2027-01-01', end: '2027-06-30' };
  expect(getEntriesOutside([inside, outside, move, other], 'goal', range)).toEqual([outside, move]);
});

describe('правила при новых датах цели', () => {
  const fit = (rules = [makeRule(), summerRule], next = year, previous = year) =>
    fitRules(rules, previous, next, today, 'new').map(({ id, from, to }) => [id, from, to]);

  it('без изменения дат остаются прежними', () => {
    expect(fitRules([makeRule(), summerRule], year, year, today, 'new')).toEqual([makeRule(), summerRule]);
  });

  it('обрезаются, а не попавшие в срок удаляются', () => {
    expect(fit(undefined, { start: '2027-02-01', end: '2027-07-15' })).toEqual([
      ['base', '2027-02-01', '2027-07-15'],
      ['summer', '2027-06-01', '2027-07-15'],
    ]);
    expect(fit(undefined, { ...year, end: '2027-04-30' })).toEqual([['base', '2027-01-01', '2027-04-30']]);
  });

  it('основное продлевается до нового конца, а замена нет', () => {
    const previous = { ...year, end: '2027-08-31' };
    expect(fit([makeRule({ to: '2027-08-31' }), summerRule], year, previous)).toEqual([
      ['base', '2027-01-01', '2027-12-31'],
      ['summer', '2027-06-01', '2027-08-31'],
    ]);
  });

  it('продление закончившейся цели не добавляет занятий в прошлое', () => {
    const previous = { ...year, end: '2027-02-28' };
    expect(fit([makeRule({ to: '2027-02-28' })], year, previous)).toEqual([
      ['base', '2027-01-01', '2027-02-28'],
      ['new', today, '2027-12-31'],
    ]);
  });

  it('более раннее начало добавляет занятия только с сегодняшнего дня', () => {
    const future = { ...year, start: '2027-05-01' };
    expect(fit([makeRule({ from: '2027-05-01' })], year, future)).toEqual([['base', today, '2027-12-31']]);
    const started = { ...year, start: '2027-02-01' };
    expect(fit([makeRule({ from: '2027-02-01' })], year, started)).toEqual([
      ['base', '2027-02-01', '2027-12-31'],
    ]);
  });
});

it('сохраняет и удаляет цель вместе с отметками', () => {
  const goal = makeScheduleGoal();
  const other = makeScheduleGoal({ id: 'other' });
  const data: AppData = {
    version: 1,
    periods: [],
    goals: [goal],
    entries: [makeEntry('2027-01-01'), makeEntry('2027-01-01', { goalId: 'other' })],
  };
  const added = saveGoal(data, other);
  expect(added.goals).toEqual([goal, other]);
  expect(saveGoal(added, { ...goal, name: 'Бег' }).goals).toEqual([{ ...goal, name: 'Бег' }, other]);
  expect(removeGoal(added, 'goal')).toEqual({ ...data, goals: [other], entries: [data.entries[1]] });
});
