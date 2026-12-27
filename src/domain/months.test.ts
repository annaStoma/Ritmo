import { expect, it } from 'vitest';
import { getGoalDays } from './days';
import { getMonths } from './months';
import { makeEntry, makeMove, makeScheduleGoal } from './testing';
import type { DayEntry } from './types';

const today = '2027-03-31';
const getGoalMonths = (start: string, end: string, entries: DayEntry[] = []) =>
  getMonths(getGoalDays(makeScheduleGoal({ start, end }), entries, today), today);

it('показывает все месяцы цели, даже если они в разных годах', () => {
  const months = getGoalMonths('2026-11-20', '2027-02-10');
  expect(months.map(({ id }) => id)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
});

it('дни вне срока цели остаются пустыми, а месяц полным', () => {
  const [november] = getGoalMonths('2026-11-20', '2026-11-30');
  expect(november?.cells).toHaveLength(30);
  expect(november?.cells[18]).toEqual({ date: '2026-11-19', day: null });
  expect(november?.cells[19]?.day).not.toBeNull();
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
  const months = getGoalMonths('2027-03-01', '2027-04-30', entries);
  expect(months.map(({ done, planned }) => [done, planned])).toEqual([
    [3, 14],
    [0, 13],
  ]);
  expect(months.map(({ isCurrent, isFuture }) => [isCurrent, isFuture])).toEqual([
    [true, false],
    [false, true],
  ]);
});
