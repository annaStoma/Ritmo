import { expect, it } from 'vitest';
import { getTermProgress } from '../../domain/term';
import { describeProgress } from './termText';

it('описывает прошедшее время', () => {
  const year = { start: '2027-01-01', end: '2027-12-31' };
  const describeOn = (today: string) => describeProgress(getTermProgress(year, today));
  expect(describeOn('2026-12-27')).toBe('Ещё не началась, 365 дней');
  expect(describeOn('2027-03-31')).toBe('Прошло 89 из 365 дней');
  expect(describeOn('2028-01-01')).toBe('Завершена, 365 дней');
  expect(describeProgress({ phase: 'active', passed: 3, total: 31 })).toBe('Прошло 3 из 31 дня');
});
