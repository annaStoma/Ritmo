import { expect, it } from 'vitest';
import { getGoalDays } from './days';
import { getMonths, getYears } from './months';
import { makeDatesGoal, makeEntry, makeMove, makeScheduleGoal } from './testing';
import type { DayEntry } from './types';

const today = '2027-03-31';
const getGoalMonths = (start: string, end: string, entries: DayEntry[] = [], year = '2027') =>
  getMonths(getGoalDays(makeScheduleGoal({ start, end }), entries, today), today, year);

it('в году всегда двенадцать месяцев, а те, где задачи нет, пустые', () => {
  const getUsed = (year: string) =>
    getGoalMonths('2026-11-20', '2027-02-10', [], year)
      .filter(({ isOutside }) => !isOutside)
      .map(({ id }) => id);
  expect(getGoalMonths('2026-11-20', '2027-02-10')).toHaveLength(12);
  expect(getUsed('2026')).toEqual(['2026-11', '2026-12']);
  expect(getUsed('2027')).toEqual(['2027-01', '2027-02']);
  expect(getYears({ start: '2026-11-20', end: '2028-02-10' })).toEqual(['2026', '2027', '2028']);
});

it('дни вне срока задачи остаются пустыми, а месяц полным', () => {
  const november = getGoalMonths('2026-11-20', '2026-11-30', [], '2026')[10];
  expect(november?.cells).toHaveLength(30);
  expect(november?.cells[18]).toEqual({ date: '2026-11-19', day: null });
  expect(november?.cells[19]?.day).not.toBeNull();
});

it('у дел по датам пустые и месяцы без плана и отметок', () => {
  const goal = makeDatesGoal();
  const entries = [makeMove('2027-08-12', '2027-09-02')];
  const months = getMonths(getGoalDays(goal, entries, today), today, '2027', true);
  expect(months.filter(({ isOutside }) => !isOutside).map(({ id }) => id)).toEqual([
    '2027-02',
    '2027-08',
    '2027-09',
  ]);
  expect(months[0]?.cells[0]?.day).toBeNull();
});

it('считает сделанное и план: перенос один раз, «не учитывать» не считается', () => {
  const entries = [
    makeEntry('2027-03-01'),
    makeEntry('2027-03-02'), // сверх плана
    makeEntry('2027-03-03', { status: 'missed' }),
    makeEntry('2027-03-05', { status: 'excused' }),
    makeMove('2027-03-08', '2027-03-09'),
    makeEntry('2027-03-09'),
  ];
  const months = getGoalMonths('2027-03-01', '2027-04-30', entries).slice(2, 4);
  expect(months.map(({ done, planned }) => [done, planned])).toEqual([
    [3, 14],
    [0, 13],
  ]);
  expect(months.map(({ isCurrent, isFuture }) => [isCurrent, isFuture])).toEqual([
    [true, false],
    [false, true],
  ]);
});
