import { describe, expect, it } from 'vitest';
import { getPeriodProgress } from '../../domain/periods';
import { describeProgress, suggestPeriodName } from './periodText';

describe('название периода', () => {
  it.each([
    ['2027-01-01', '2027-12-31', '2027 год'],
    ['2027-01-01', '2027-06-30', 'Первое полугодие 2027'],
    ['2027-07-01', '2027-12-31', 'Второе полугодие 2027'],
    ['2027-01-01', '2027-03-31', 'Январь – март 2027'],
    ['2027-12-01', '2028-02-29', 'Декабрь 2027 – февраль 2028'],
    ['2027-05-01', '2027-05-31', 'Май 2027'],
    ['2027-01-15', '2027-04-14', '15 января – 14 апреля 2027'],
    ['2027-06-01', '2028-05-31', 'Июнь 2027 – май 2028'],
  ])('%s – %s: %s', (start, end, name) => {
    expect(suggestPeriodName({ start, end })).toBe(name);
  });
});

it('описывает прошедшее время', () => {
  const year = { start: '2027-01-01', end: '2027-12-31' };
  const describeOn = (today: string) => describeProgress(getPeriodProgress(year, today));
  expect(describeOn('2026-12-27')).toBe('Ещё не начался, 365 дней');
  expect(describeOn('2027-03-31')).toBe('Прошло 89 из 365 дней');
  expect(describeOn('2028-01-01')).toBe('Завершён, 365 дней');
  expect(describeProgress({ phase: 'active', passed: 3, total: 31 })).toBe('Прошло 3 из 31 дня');
});
