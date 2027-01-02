import { expect, it } from 'vitest';
import { ALL_DAY } from './rules';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal } from './testing';
import type { DayEntry } from './types';
import { getTodayItems, getWeek, getWeekRange, getWeekSummary } from './week';

const today = '2027-03-31'; // среда
const body = makeScheduleGoal({ id: 'body' });
const english = makeScheduleGoal({
  id: 'english',
  start: '2027-03-01',
  end: '2027-04-02',
  rules: [makeRule({ weekdays: [1, 2, 3, 4, 5, 6, 7], time: '08:00' })],
});
const savings = makeSavingsGoal({ id: 'savings' });

const list = (goals = [body, english, savings], entries: DayEntry[] = []) =>
  getWeek(goals, entries, today).map(({ items }) =>
    items.map(({ goal, time, state }) => `${goal.id} ${time} ${state}`),
  );

it('неделя идёт с понедельника по воскресенье', () => {
  const week = { start: '2027-03-29', end: '2027-04-04' };
  expect(getWeekRange('2027-03-29')).toEqual(week);
  expect(getWeekRange(today)).toEqual(week);
  expect(getWeekRange('2027-04-04')).toEqual(week);
  expect(getWeekRange('2027-01-02')).toEqual({ start: '2026-12-28', end: '2027-01-03' });
});

it('собирает дела из всех сроков по времени', () => {
  expect(list()).toEqual([
    ['english 08:00 unmarked', 'body 19:00 unmarked'],
    ['english 08:00 unmarked'],
    ['english 08:00 planned', 'body 19:00 planned', 'savings null planned'],
    ['english 08:00 planned'],
    ['english 08:00 planned', 'body 19:00 planned'],
    [], // срок английского закончился в пятницу
    [],
  ]);
});

it('у каждого занятия дня своя строка и своя отметка', () => {
  const goal = makeScheduleGoal({
    rules: [
      makeRule({ name: 'Силовая' }),
      makeRule({ id: 'cardio', name: 'Кардио', weekdays: [1], time: ALL_DAY }),
    ],
  });
  const entry = makeEntry('2027-03-29', {
    activities: [{ id: 'base', name: 'Силовая', time: '19:00', mark: 'good' }],
  });
  const [monday] = getWeek([goal], [entry], today);
  expect(monday?.items.map(({ name, state }) => [name, state])).toEqual([
    ['Кардио', 'unmarked'],
    ['Силовая', 'good'],
  ]);
});

it('перенесённое показывает на новом дне, а «Не учитывать» убирает', () => {
  const entries = [
    makeMove('2027-03-31', '2027-04-01', '10:00'),
    makeEntry('2027-04-02', { status: 'excused' }),
  ].map((entry) => ({ ...entry, goalId: 'body' }));
  expect(list([body], entries)).toEqual([
    ['body 19:00 unmarked'], [], [], ['body 10:00 planned'], [], [], [],
  ]);
});

it('считает сделанное и оставшееся, в том числе сделанное вне плана', () => {
  const entries = [
    makeEntry('2027-03-29', { goalId: 'body', status: 'missed' }),
    makeEntry('2027-03-30', { goalId: 'body', quality: 'bad' }),
  ];
  expect(getWeekSummary(getWeek([body], entries, today))).toEqual({ total: 4, done: 1, ahead: 2 });
});

it('показывает и следующую неделю', () => {
  const next = getWeek([body, english], [], today, '2027-04-07');
  expect(next.map(({ date, items }) => [date, items.length])).toEqual([
    ['2027-04-05', 1],
    ['2027-04-06', 0],
    ['2027-04-07', 1],
    ['2027-04-08', 0],
    ['2027-04-09', 1],
    ['2027-04-10', 0],
    ['2027-04-11', 0],
  ]);
  expect(getWeekSummary(next)).toEqual({ total: 3, done: 0, ahead: 3 });
});

it('сегодняшнее занятие ждёт отметки, как только прошло его время', () => {
  const goal = makeScheduleGoal({
    rules: [
      makeRule({ id: 'a', name: 'Созвон', weekdays: [1, 2, 3, 4, 5, 6, 7], time: '18:00' }),
      makeRule({ id: 'b', name: 'Чтение', weekdays: [1, 2, 3, 4, 5, 6, 7], time: 'allDay' }),
    ],
  });
  const getToday = (now: string) =>
    getWeek([goal], [], today, today, now)
      .find(({ date }) => date === today)
      ?.items.map(({ name, state, isPassed }) => [name, state, isPassed]);
  const allDay = ['Чтение', 'planned', false];
  expect(getToday('18:00')).toEqual([allDay, ['Созвон', 'planned', false]]);
  expect(getToday('18:01')).toEqual([allDay, ['Созвон', 'unmarked', true]]);
  const ahead = (now: string) => getWeekSummary(getWeek([goal], [], today, today, now)).ahead;
  expect(ahead('18:00') - ahead('18:01')).toBe(1);
});

it('сегодня каждое занятие стоит отдельно и со своей отметкой', () => {
  const lessons = makeScheduleGoal({
    id: 'lessons',
    rules: [
      makeRule({ id: 'read', name: 'Чтение', time: '20:15', weekdays: [3] }),
      makeRule({ id: 'call', name: 'Созвон', time: '07:00', weekdays: [3] }),
    ],
  });
  const entry = makeEntry(today, {
    goalId: 'lessons',
    activities: [{ id: 'call', name: 'Созвон', time: '07:00', mark: 'medium' }],
  });
  const items = getTodayItems([body, lessons], [entry], today);
  expect(items.map(({ goal, name, state }) => [goal.id, name, state])).toEqual([
    ['lessons', 'Созвон', 'medium'],
    ['body', undefined, 'planned'],
    ['lessons', 'Чтение', 'planned'],
  ]);
  const later = getTodayItems([body, lessons], [entry], today, '19:30');
  expect(later.map(({ state, isPassed }) => [state, isPassed])).toEqual([
    ['medium', true],
    ['unmarked', true],
    ['planned', false],
  ]);
});
