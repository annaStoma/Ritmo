import { expect, it } from 'vitest';
import { getTermProgress } from '../../domain/term';
import { describeProgress } from './termText';

it('описывает прошедшее время', () => {
  const year = { start: '2027-01-01', end: '2027-12-31' };
  const describeOn = (today: string) => describeProgress(getTermProgress(year, today));
  const length = { label: 'Длительность', text: '365 дней' };
  expect(describeOn('2026-12-27')).toEqual(length);
  expect(describeOn('2027-03-31')).toEqual({ label: 'Прошло', text: '89 из 365 дней' });
  expect(describeOn('2028-01-01')).toEqual(length);
  expect(describeProgress({ phase: 'active', passed: 3, total: 31 }).text).toBe('3 из 31 дня');
});
