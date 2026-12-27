import { describe, expect, it } from 'vitest';
import { changeDayOfMonth } from './contributions';
import { buildPlan } from './plan';
import { makeEntry, makeMove, makeSavingsGoal } from './testing';
import type { DayEntry, SavingsGoal } from './types';

const today = '2026-12-27';
const goal = makeSavingsGoal({ start: '2026-12-01', end: '2027-02-28', dayOfMonth: 3 });
const paid = makeEntry('2026-12-03', { amount: 100 });
const getDates = (target: SavingsGoal, entries: DayEntry[] = []) => [
  ...buildPlan(target, entries).keys(),
];

describe('смена дня взноса', () => {
  it('месяц с отметкой остаётся со старым днём, следующие берут новый', () => {
    const changed = changeDayOfMonth(goal, 15, [paid], today);
    expect(changed.dayOfMonth).toBe(15);
    expect(getDates(changed, [paid])).toEqual(['2026-12-03', '2027-01-15', '2027-02-15']);
  });

  it('текущий месяц без отметки берёт новый день, если он ещё не прошёл', () => {
    expect(getDates(changeDayOfMonth(goal, 30, [], today))).toEqual([
      '2026-12-30',
      '2027-01-30',
      '2027-02-28',
    ]);
    expect(getDates(changeDayOfMonth(goal, 27, [], today))[0]).toBe('2026-12-27');
    expect(getDates(changeDayOfMonth(goal, 15, [], today))[0]).toBe('2026-12-03');
  });

  it('прошедшие месяцы не меняются и без отметок, в том числе при второй смене', () => {
    const first = changeDayOfMonth(goal, 15, [paid], today);
    const second = changeDayOfMonth(first, 20, [paid], '2027-02-01');
    expect(getDates(second)).toEqual(['2026-12-03', '2027-01-15', '2027-02-20']);
  });

  it('не трогает будущий месяц с переносом, а остальные меняет', () => {
    const move = makeMove('2027-02-03', '2027-02-10');
    const changed = changeDayOfMonth(goal, 15, [paid, move], today);
    expect(getDates(changed, [paid, move])).toEqual(['2026-12-03', '2027-01-15', '2027-02-10']);
  });

  it('прежний день возвращается без следов', () => {
    const changed = changeDayOfMonth(goal, 15, [paid], today);
    expect(changeDayOfMonth(changed, 3, [paid], today)).toEqual(goal);
    expect(changeDayOfMonth(changed, 15, [paid], '2027-02-01')).toBe(changed);
  });

  it('отметки других целей не считаются', () => {
    const other = { ...paid, goalId: 'other' };
    expect(getDates(changeDayOfMonth(goal, 30, [other], today))[0]).toBe('2026-12-30');
  });

  it('до начала срока меняет все месяцы', () => {
    expect(changeDayOfMonth(goal, 15, [], '2026-11-01')).toEqual({ ...goal, dayOfMonth: 15 });
  });
});
