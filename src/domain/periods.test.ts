import { describe, expect, it } from 'vitest';
import {
  getDefaultPeriodStart,
  getGoalsOutside,
  getPeriodProgress,
  getPresetEnd,
  removePeriod,
  savePeriod,
  sortPeriods,
  validatePeriodDates,
} from './periods';
import { makeEntry, makeScheduleGoal } from './testing';
import type { AppData, Period } from './types';

const makePeriod = (id: string, start: string, end: string): Period => ({ id, name: id, start, end });
const year = makePeriod('period', '2027-01-01', '2027-12-31');

describe('даты периода', () => {
  it('считает конец по длительности', () => {
    expect(getPresetEnd('year', '2027-01-01')).toBe('2027-12-31');
    expect(getPresetEnd('year', '2028-02-29')).toBe('2029-02-27');
    expect(getPresetEnd('halfYear', '2027-01-01')).toBe('2027-06-30');
    expect(getPresetEnd('quarter', '2027-10-15')).toBe('2028-01-14');
  });

  it('предлагает начать с января, а в декабре со следующего', () => {
    expect(getDefaultPeriodStart('2027-03-31')).toBe('2027-01-01');
    expect(getDefaultPeriodStart('2026-12-27')).toBe('2027-01-01');
  });

  it('находит ошибки в датах', () => {
    expect(validatePeriodDates(year)).toBeNull();
    expect(validatePeriodDates({ start: '2027-01-01', end: '2027-01-01' })).toBeNull();
    expect(validatePeriodDates({ start: '', end: '2027-01-01' })).toBe('badStart');
    expect(validatePeriodDates({ start: '2027-01-01', end: '0202-01-01' })).toBe('badEnd');
    expect(validatePeriodDates({ start: '2027-01-02', end: '2027-01-01' })).toBe('endBeforeStart');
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
    expect(getPeriodProgress(year, today)).toEqual({ phase, passed, total: 365 });
  });
});

it('ставит текущие периоды первыми, а завершённые последними', () => {
  const periods = [
    makePeriod('давний', '2025-01-01', '2025-12-31'),
    makePeriod('недавний', '2026-10-01', '2026-12-31'),
    makePeriod('дальний', '2028-07-01', '2028-12-31'),
    makePeriod('ближний', '2028-01-01', '2028-06-30'),
    year,
  ];
  const names = sortPeriods(periods, '2027-03-31').map(({ name }) => name);
  expect(names).toEqual(['period', 'ближний', 'дальний', 'недавний', 'давний']);
});

describe('изменение данных', () => {
  const goal = makeScheduleGoal();
  const otherGoal = makeScheduleGoal({ id: 'other', periodId: 'other' });
  const other = makePeriod('other', '2028-01-01', '2028-12-31');
  const data: AppData = {
    version: 1,
    periods: [year, other],
    goals: [goal, otherGoal],
    entries: [makeEntry('2027-01-01'), makeEntry('2028-01-03', { goalId: 'other' })],
  };

  it('показывает, какие цели мешают сократить период', () => {
    expect(getGoalsOutside(data.goals, 'period', { start: '2027-01-01', end: '2027-11-30' })).toEqual([goal]);
    expect(getGoalsOutside(data.goals, 'period', year)).toEqual([]);
  });

  it('добавляет новый период и изменяет существующий', () => {
    const added = makePeriod('new', '2029-01-01', '2029-12-31');
    expect(savePeriod(data, added).periods).toEqual([year, other, added]);
    expect(savePeriod(data, { ...year, name: 'Год' }).periods).toEqual([{ ...year, name: 'Год' }, other]);
  });

  it('удаляет период с целями и отметками, не трогая остальные', () => {
    expect(removePeriod(data, 'period')).toEqual({
      version: 1,
      periods: [other],
      goals: [otherGoal],
      entries: [data.entries[1]],
    });
  });
});
