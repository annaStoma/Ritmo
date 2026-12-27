import { describe, expect, it } from 'vitest';
import { countDays, getWeekday, isRangeInside, listDates, shiftDate, toISODate } from './dates';

describe('даты', () => {
  it('берёт местный день в начале и в конце суток', () => {
    expect(toISODate(new Date(2027, 2, 31, 0, 0, 1))).toBe('2027-03-31');
    expect(toISODate(new Date(2027, 2, 31, 23, 59, 59))).toBe('2027-03-31');
  });

  it('считает 29 февраля в високосном году', () => {
    expect(shiftDate('2028-02-28', 1)).toBe('2028-02-29');
    expect(shiftDate('2027-02-28', 1)).toBe('2027-03-01');
    expect(countDays({ start: '2028-01-01', end: '2028-12-31' })).toBe(366);
    expect(countDays({ start: '2027-01-01', end: '2027-12-31' })).toBe(365);
  });

  it('перечисляет дни года без пропусков и повторов, несмотря на перевод часов', () => {
    const dates = listDates({ start: '2027-01-01', end: '2027-12-31' });
    expect(dates).toHaveLength(365);
    expect(new Set(dates).size).toBe(365);
    expect(dates.at(-1)).toBe('2027-12-31');
  });

  it('начинает неделю с понедельника', () => {
    expect(getWeekday('2027-03-29')).toBe(1);
    expect(getWeekday('2027-03-28')).toBe(7);
  });

  it('проверяет, что один срок внутри другого', () => {
    const year = { start: '2027-01-01', end: '2027-12-31' };
    expect(isRangeInside(year, year)).toBe(true);
    expect(isRangeInside({ start: '2026-12-31', end: '2027-02-01' }, year)).toBe(false);
    expect(isRangeInside({ start: '2027-03-02', end: '2027-03-01' }, year)).toBe(false);
  });
});
