import { expect, it } from 'vitest';
import { getMovedTo, markDays, removeEntry, saveEntry } from './entries';
import { makeEntry, makeSavingsGoal, makeScheduleGoal } from './testing';
import type { AppData } from './types';

const first = makeEntry('2027-03-01');
const other = makeEntry('2027-03-01', { id: 'other', goalId: 'other' });
const data: AppData = { version: 1, periods: [], goals: [], entries: [first, other] };

it('заменяет отметку того же дня и не трогает другую цель', () => {
  const missed = makeEntry('2027-03-01', { id: 'new', status: 'missed' });
  expect(saveEntry(data, missed).entries).toEqual([other, missed]);
});

it('удаляет отметку', () => {
  expect(removeEntry(data, first.id).entries).toEqual([other]);
});

it('отмечает несколько дней, но не переписывает готовые отметки', () => {
  let id = 0;
  const days = ['2027-03-01', '2027-03-03', '2027-03-05'].map((date) => ({ goalId: 'goal', date }));
  const { entries } = markDays(data, days, 'excused', () => `id${++id}`);
  expect(entries).toEqual([
    first,
    other,
    { id: 'id1', goalId: 'goal', date: '2027-03-03', status: 'excused' },
    { id: 'id2', goalId: 'goal', date: '2027-03-05', status: 'excused' },
  ]);
});

it('у перенесённого взноса время пустое', () => {
  expect(getMovedTo(makeScheduleGoal(), '2027-03-02', '09:30')?.time).toBe('09:30');
  expect(getMovedTo(makeSavingsGoal(), '2027-03-02', '')?.time).toBe('00:00');
});
