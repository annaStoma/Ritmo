import { expect, it } from 'vitest';
import { ALL_DAY } from './rules';
import { countUnmarked, getSessions } from './sessions';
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

it('дела на весь день стоят первыми', () => {
  const food = makeScheduleGoal({ id: 'food', start, rules: [makeRule({ time: ALL_DAY })] });
  const { today } = getSessions([savings, body, guitar, food], [], '2027-03-31');
  expect(today.map(({ goal }) => goal.id)).toEqual(['food', 'guitar', 'body', 'savings']);
});

it('собирает неотмеченные дни, недавние сверху, без сегодняшнего', () => {
  expect(list().unmarked).toEqual(['body 03-29', 'guitar 03-28', 'body 03-26']);
});

it('считает забытые дни по срокам', () => {
  const makePeriod = (id: string) => ({ id, name: id, start, end: '2027-12-31' });
  const other = { ...guitar, id: 'other', periodId: 'other' };
  const entries = [makeEntry('2027-03-28', { goalId: 'other' })];
  const groups = countUnmarked(
    [makePeriod('period'), makePeriod('other')],
    [savings, body, guitar, other],
    entries,
    '2027-03-31',
  );
  expect(groups.map(({ period, goals, count }) => [period.id, goals.map(({ id }) => id), count])).toEqual([
    ['period', ['body', 'guitar'], 3],
  ]);
});

it('показывает название занятия', () => {
  const named = makeScheduleGoal({ start, rules: [makeRule({ name: 'Силовая' })] });
  expect(getSessions([named], [], '2027-03-31').today[0]?.name).toBe('Силовая');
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

it('перенесённое и не учитываемое сегодня в списке не остаётся, а перенесённое на сегодня есть', () => {
  const getToday = (entries: DayEntry[]) =>
    getSessions([body, guitar], entries, '2027-03-31').today.map(({ goal, time }) => [goal.id, time]);
  const move = { ...makeMove('2027-03-31', '2027-04-01'), goalId: 'guitar' };
  expect(getToday([move])).toEqual([['body', '19:00']]);
  expect(getToday([makeEntry('2027-03-31', { goalId: 'body', status: 'excused' })])).toEqual([
    ['guitar', '08:00'],
  ]);
  const incoming = { ...makeMove('2027-03-29', '2027-03-31', '12:00'), goalId: 'evening' };
  const evening = makeScheduleGoal({ id: 'evening', start, rules: [makeRule({ weekdays: [1] })] });
  expect(getSessions([evening], [incoming], '2027-03-31').today[0]?.time).toBe('12:00');
});
