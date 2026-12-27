import { expect, it } from 'vitest';
import { clampDate, getDateByKey } from './calendarKeys';

const range = { start: '2027-01-10', end: '2027-04-20' };
const go = (key: string, date = '2027-03-31') => getDateByKey(key, date, range);

it('стрелки ходят по дням и неделям, в том числе в соседний месяц', () => {
  expect(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map((key) => go(key))).toEqual([
    '2027-03-30',
    '2027-04-01',
    '2027-03-24',
    '2027-04-07',
  ]);
});

it('Home и End ведут к краям недели, PageUp и PageDown на месяц', () => {
  expect(['Home', 'End', 'PageUp'].map((key) => go(key))).toEqual([
    '2027-03-29',
    '2027-04-04',
    '2027-02-28',
  ]);
});

it('не выходит за срок цели и не трогает другие клавиши', () => {
  expect(go('PageDown')).toBe('2027-04-20');
  expect(go('ArrowUp', '2027-01-12')).toBe('2027-01-10');
  expect(go('Tab')).toBeNull();
  expect(clampDate('2028-01-01', range)).toBe('2027-04-20');
});
