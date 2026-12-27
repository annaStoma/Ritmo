import { expect, it } from 'vitest';
import { parseDateText } from './parseDateText';

it('читает дату, введённую с клавиатуры', () => {
  expect(['31.03.2027', ' 1.4.2027 ', '1/4/2027', '2027-04-01'].map(parseDateText)).toEqual([
    '2027-03-31',
    '2027-04-01',
    '2027-04-01',
    '2027-04-01',
  ]);
  expect(['', '31.03', '31.03.20', '30.02.2027', 'завтра'].map(parseDateText)).toEqual(
    Array(5).fill(null),
  );
});
