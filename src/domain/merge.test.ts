import { describe, expect, it } from 'vitest';
import { isEqual, mergeData } from './merge';
import { makeEntry, makeScheduleGoal } from './testing';
import type { AppData } from './types';

const period = { id: 'period', name: '2027', start: '2027-01-01', end: '2027-12-31' };
const goal = makeScheduleGoal({ measurements: [{ date: '2027-01-10', value: 71 }] });
const first = makeEntry('2027-01-01', { quality: 'good' });
const second = makeEntry('2027-01-04', { quality: 'good' });
const make = (patch: Partial<AppData> = {}): AppData => ({
  version: 1,
  periods: [period],
  goals: [goal],
  entries: [first, second],
  ...patch,
});
const base = make();

describe('слияние данных с двух устройств', () => {
  it('объединяет отметки, добавленные в разных местах', () => {
    const mine = makeEntry('2027-01-06');
    const theirs = makeEntry('2027-01-08');
    const merged = mergeData(
      base,
      make({ entries: [first, second, mine] }),
      make({ entries: [first, second, theirs] }),
    );
    expect(merged.entries).toEqual([first, second, mine, theirs]);
  });

  it('удаление на одном устройстве не отменяется вторым', () => {
    expect(mergeData(base, make({ entries: [second] }), base).entries).toEqual([second]);
    expect(mergeData(base, base, make({ entries: [second] })).entries).toEqual([second]);
  });

  it('берёт изменение оттуда, где оно было, а при споре остаётся местное', () => {
    const bad = { ...first, quality: 'bad' as const };
    const medium = { ...first, quality: 'medium' as const };
    const remote = make({ entries: [bad, second] });
    expect(mergeData(base, base, remote).entries).toEqual([bad, second]);
    expect(mergeData(base, make({ entries: [medium, second] }), remote).entries).toEqual([medium, second]);
  });

  it('один день, отмеченный на двух устройствах, не раздваивается', () => {
    const mine = makeEntry('2027-01-06', { id: 'a' });
    const theirs = makeEntry('2027-01-06', { id: 'b' });
    const merged = mergeData(base, make({ entries: [mine] }), make({ entries: [theirs] }));
    expect(merged.entries).toEqual([mine]);
  });

  it('объединяет измерения цели, даже если на другом устройстве поменяли её название', () => {
    const local = { ...goal, measurements: [...goal.measurements, { date: '2027-02-10', value: 70 }] };
    const remote = {
      ...goal,
      name: 'Форма',
      measurements: [...goal.measurements, { date: '2027-02-05', value: 70.5 }],
    };
    expect(mergeData(base, make({ goals: [local] }), make({ goals: [remote] })).goals).toEqual([
      {
        ...goal,
        name: 'Форма',
        measurements: [
          { date: '2027-01-10', value: 71 },
          { date: '2027-02-05', value: 70.5 },
          { date: '2027-02-10', value: 70 },
        ],
      },
    ]);
  });

  it('без прошлой синхронизации ничего не теряет', () => {
    const other = { ...period, id: 'other' };
    const merged = mergeData(null, make(), make({ periods: [other], goals: [], entries: [] }));
    expect(merged).toEqual(make({ periods: [period, other] }));
  });

  it('не оставляет цели и отметки без удалённого периода', () => {
    const local = make({ entries: [first, second, makeEntry('2027-01-06')] });
    const remote = make({ periods: [], goals: [], entries: [] });
    expect(mergeData(base, local, remote)).toEqual(remote);
  });
});

it('порядок полей не считается изменением', () => {
  expect(isEqual({ a: 1, b: [{ c: 2, d: 3 }] }, { b: [{ d: 3, c: 2 }], a: 1 })).toBe(true);
  expect(isEqual([1, 2], [2, 1])).toBe(false);
});
