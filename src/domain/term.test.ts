import { describe, expect, it } from 'vitest';
import {
  getDefaultStart,
  getNextDay,
  getPresetEnd,
  getTermProgress,
  getYearsTerm,
  groupGoals,
  validateTerm,
} from './term';
import { makeDatesGoal, makeEntry, makeScheduleGoal } from './testing';

const year = { start: '2027-01-01', end: '2027-12-31' };

describe('даты срока', () => {
  it('считает конец по длительности', () => {
    expect(getPresetEnd('year', '2027-01-01')).toBe('2027-12-31');
    expect(getPresetEnd('year', '2028-02-29')).toBe('2029-02-27');
    expect(getPresetEnd('halfYear', '2027-01-01')).toBe('2027-06-30');
    expect(getPresetEnd('quarter', '2027-10-15')).toBe('2028-01-14');
  });

  it('предлагает начать с января, а в декабре со следующего', () => {
    expect(getDefaultStart('2027-03-31')).toBe('2027-01-01');
    expect(getDefaultStart('2026-12-27')).toBe('2027-01-01');
  });

  it('находит ошибки в датах', () => {
    expect(validateTerm(year)).toBeNull();
    expect(validateTerm({ start: '2027-01-01', end: '2027-01-01' })).toBeNull();
    expect(validateTerm({ start: '', end: '2027-01-01' })).toBe('badStart');
    expect(validateTerm({ start: '2027-01-01', end: '0202-01-01' })).toBe('badEnd');
    expect(validateTerm({ start: '2027-01-02', end: '2027-01-01' })).toBe('endBeforeStart');
  });
});

describe('прошедшее время', () => {
  it.each([
    ['2026-12-31', 'future', 0],
    ['2027-01-01', 'active', 0],
    ['2027-03-31', 'active', 89],
    ['2027-12-31', 'active', 364],
    ['2028-01-01', 'ended', 365],
  ])('на %s: %s, прошло %i', (today, phase, passed) => {
    expect(getTermProgress(year, today)).toEqual({ phase, passed, total: 365 });
  });
});

it('раскладывает задачи: текущие, по датам, будущие и завершённые', () => {
  const make = (id: string, start: string, end: string) => makeScheduleGoal({ id, start, end });
  const makeDates = (id: string, ...dates: string[]) =>
    makeDatesGoal({ id, dates: dates.map((date) => ({ date, time: 'allDay' })) });
  const goals = [
    make('давняя', '2025-01-01', '2025-12-31'),
    make('недавняя', '2026-10-01', '2026-12-31'),
    make('дальняя', '2028-07-01', '2028-12-31'),
    make('ближняя', '2028-01-01', '2028-06-30'),
    makeDates('летом', '2027-07-01'),
    makeDates('забытое', '2027-02-10', '2027-08-12'),
    makeDates('сделанное', '2027-02-10'),
    make('год', year.start, year.end),
  ];
  const entries = [makeEntry('2027-02-10', { goalId: 'сделанное' })];
  const groups = groupGoals(goals, entries, '2027-03-31');
  const getNames = (list: { id: string }[]) => list.map(({ id }) => id);
  expect(getNames(groups.active)).toEqual(['год']);
  expect(getNames(groups.dated)).toEqual(['забытое', 'летом']);
  expect(getNames(groups.future)).toEqual(['ближняя', 'дальняя']);
  expect(getNames(groups.ended)).toEqual(['сделанное', 'недавняя', 'давняя']);
  expect(getNextDay(makeDatesGoal(), [makeEntry('2027-02-10')], '2027-03-31')?.date).toBe('2027-08-12');
});

it('срок дела по датам это целые годы', () => {
  expect(getYearsTerm(['2028-02-01', '2027-12-30'])).toEqual({ start: '2027-01-01', end: '2028-12-31' });
});
