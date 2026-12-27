import { expect, it } from 'vitest';
import { getLatestMeasurement, getResultShare, setMeasurement } from './measurements';

const list = [
  { date: '2027-01-10', value: 71 },
  { date: '2027-02-10', value: 70 },
];

it('хранит измерения по датам и заменяет значение за тот же день', () => {
  expect(setMeasurement(list, { date: '2027-01-20', value: 70.5 }).map(({ value }) => value)).toEqual([71, 70.5, 70]);
  expect(setMeasurement(list, { date: '2027-01-10', value: 72 })).toEqual([{ date: '2027-01-10', value: 72 }, list[1]]);
});

it('находит последнее измерение при любом порядке', () => {
  expect(getLatestMeasurement([...list].reverse())).toEqual(list[1]);
  expect(getLatestMeasurement([])).toBeNull();
});

it('считает долю пути и вниз, и вверх, не выходя за края', () => {
  const weight = { label: 'Вес', unit: 'кг', startValue: 72, targetValue: 64 };
  const score = { label: 'Балл', unit: '', startValue: 5, targetValue: 7 };
  expect(getResultShare(weight, 70)).toBe(0.25);
  expect(getResultShare(weight, 75)).toBe(0);
  expect(getResultShare(weight, 60)).toBe(1);
  expect(getResultShare(score, 6)).toBe(0.5);
});
