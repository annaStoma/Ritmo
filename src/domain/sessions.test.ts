import { expect, it } from 'vitest';
import { getSessions } from './sessions';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal } from './testing';
import type { DayEntry } from './types';

const start = '2027-03-26';
const body = makeScheduleGoal({ id: 'body', start });
const guitar = makeScheduleGoal({
  id: 'guitar',
  start,
  rules: [makeRule({ weekdays: [3, 7], time: '08:00' })],
});
const savings = makeSavingsGoal({ id: 'savings', start });

function list(entries: DayEntry[] = []) {
  const { today, unmarked } = getSessions([savings, body, guitar], entries, '2027-03-31');
  const format = (items: typeof today) => items.map(({ goal, day }) => `${goal.id} ${day.date.slice(5)}`);
  return { today: format(today), unmarked: format(unmarked) };
}

it('собирает сегодняшние занятия по времени, взнос последним', () => {
  expect(list().today).toEqual(['guitar 03-31', 'body 03-31', 'savings 03-31']);
});

it('собирает неотмеченные дни, недавние сверху, без сегодняшнего', () => {
  expect(list().unmarked).toEqual(['body 03-29', 'guitar 03-28', 'body 03-26']);
});

it('отмеченное сегодня остаётся в списке, прошедшее уходит', () => {
  const entries = [
    makeEntry('2027-03-31', { goalId: 'body' }),
    makeEntry('2027-03-29', { goalId: 'body', status: 'missed' }),
    { ...makeMove('2027-03-28', '2027-03-30'), goalId: 'guitar' },
  ];
  expect(list(entries)).toEqual({
    today: ['guitar 03-31', 'body 03-31', 'savings 03-31'],
    unmarked: ['guitar 03-30', 'body 03-26'],
  });
});

it('перенесённое сегодня занятие остаётся на своём месте со своим временем', () => {
  const getToday = (entries: DayEntry[]) =>
    getSessions([body, guitar], entries, '2027-03-31').today.map(({ goal, time }) => [goal.id, time]);
  const move = { ...makeMove('2027-03-31', '2027-04-01'), goalId: 'guitar' };
  expect(getToday([move])).toEqual([
    ['guitar', '08:00'],
    ['body', '19:00'],
  ]);
  const incoming = { ...makeMove('2027-03-28', '2027-03-31', '12:00'), goalId: 'guitar' };
  expect(getToday([incoming, move])[0]).toEqual(['guitar', '12:00']);
});
