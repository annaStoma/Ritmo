import { expect, it } from 'vitest';
import { formatPercent } from './formatNumber';

it('доли меньше процента показывает с десятыми', () => {
  expect([0, 0.0001, 0.00165, 0.0099, 0.014, 0.456, 1].map(formatPercent)).toEqual([
    '0%',
    '0,1%',
    '0,2%',
    '1%',
    '1%',
    '46%',
    '100%',
  ]);
});
