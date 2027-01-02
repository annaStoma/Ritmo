import { describe, expect, it } from 'vitest';
import { getGoalDays } from './days';
import { groupSlots, type Slot } from './rules';
import { changeSchedule } from './schedule';
import { makeEntry, makeMove, makeRule, makeScheduleGoal } from './testing';
import type { DayEntry } from './types';

const today = '2027-04-03'; // суббота
const call = makeRule({ id: 'call', name: 'Созвон', weekdays: [6], time: '18:00' });
const reading: Slot = { ...call, id: 'slot', name: 'Чтение', time: '20:15', from: today };
const goal = makeScheduleGoal({ rules: [call] });

function change(slots: Slot[], entries: DayEntry[], before = goal) {
  let count = 0;
  const result = changeSchedule(before, groupSlots(slots), entries, today, () => `new${++count}`);
  const getDay = (date: string) =>
    getGoalDays(result.goal, result.entries, today).find((day) => day.date === date);
  const getMarks = (date: string) =>
    getDay(date)?.activities.map(({ name, time, mark }) => [name, time, mark]);
  return { ...result, getDay, getMarks };
}

describe('сегодня уже отмечено', () => {
  const done = [makeEntry(today, { quality: 'fine' })];

  it('новое занятие появляется без отметки, а прежняя остаётся за своим', () => {
    expect(change([call, reading], done).getMarks(today)).toEqual([
      ['Созвон', '18:00', 'fine'],
      ['Чтение', '20:15', null],
    ]);
    const missed = [makeEntry(today, { status: 'missed' })];
    expect(change([call, reading], missed).getMarks(today)?.[0]).toEqual(['Созвон', '18:00', 'missed']);
  });

  it('занятие, которое начиналось завтра, можно начать с сегодня', () => {
    const before = makeScheduleGoal({
      rules: [call, makeRule({ ...reading, id: 'reading', from: '2027-04-04' })],
    });
    const slots = [call, { ...reading, id: 'reading' }];
    expect(change(slots, done, before).getMarks(today)).toEqual([
      ['Созвон', '18:00', 'fine'],
      ['Чтение', '20:15', null],
    ]);
  });

  it('новое время действует уже сегодня, отметка не теряется', () => {
    const result = change([{ ...call, time: '19:00' }, reading], done);
    expect(result.isFromTomorrow).toBe(false);
    expect(result.getMarks(today)).toEqual([
      ['Созвон', '19:00', 'fine'],
      ['Чтение', '20:15', null],
    ]);
    expect(result.getMarks('2027-03-27')).toEqual([['Созвон', '18:00', null]]);
  });

  it('отдельные отметки переходят за занятием, у которого изменилось время', () => {
    const before = makeScheduleGoal({ rules: [call, makeRule({ ...reading, id: 'reading' })] });
    const entry = makeEntry(today, {
      activities: [{ id: 'call', name: 'Созвон', time: '18:00', mark: 'bad' }],
    });
    const slots = [{ ...call, time: '19:00' }, { ...reading, id: 'reading' }];
    expect(change(slots, [entry], before).getMarks(today)).toEqual([
      ['Созвон', '19:00', 'bad'],
      ['Чтение', '20:15', null],
    ]);
  });

  it('если отмеченное занятие с сегодня убрали, правка начинается завтра', () => {
    const result = change([{ ...call, weekdays: [7] }], done);
    expect(result.isFromTomorrow).toBe(true);
    expect(result.getDay(today)).toMatchObject({ state: 'fine', planned: { name: 'Созвон' } });
    expect(result.getDay('2027-04-04')?.state).toBe('planned');
    expect(result.getDay('2027-04-10')?.state).toBe('none');
  });

  it('и новое занятие при этом всё равно появляется сегодня', () => {
    const result = change([{ ...call, weekdays: [7] }, reading], done);
    expect(result.getMarks(today)).toEqual([
      ['Созвон', '18:00', 'fine'],
      ['Чтение', '20:15', null],
    ]);
  });
});

it('сделанное сегодня вне плана попадает в план, если этот день добавили', () => {
  const before = makeScheduleGoal({ rules: [{ ...call, weekdays: [1] }] });
  const entries = [makeEntry(today, { quality: 'good' })];
  const result = change([{ ...call, weekdays: [1, 6] }], entries, before);
  expect(result.getDay(today)).toMatchObject({ state: 'good', planned: { time: '18:00' } });
});

it('прошедшие дни и чужие отметки не меняет', () => {
  const entries = [
    makeEntry('2027-03-27', { quality: 'bad' }),
    makeEntry(today, { quality: 'bad', goalId: 'other' }),
  ];
  const result = change([{ ...call, time: '09:00' }, reading], entries);
  expect(result.entries).toEqual(entries);
  expect(result.getMarks('2027-03-27')).toEqual([['Созвон', '18:00', 'bad']]);
});

it('срок для всех остальных дат тоже действует с сегодня', () => {
  const daily = { ...call, weekdays: [1, 2, 3, 4, 5, 6, 7], isDefault: true };
  const result = change([daily], [makeEntry(today, { quality: 'good' })]);
  expect(result.isFromTomorrow).toBe(false);
  expect(result.getDay('2027-04-02')?.state).toBe('none');
  expect(result.getDay(today)?.state).toBe('good');
  expect(result.getDay('2027-04-04')?.state).toBe('planned');
});

describe('перенесённые дни', () => {
  const sunday: Slot = { ...call, id: 'sunday', name: 'Бег', weekdays: [7], time: '09:00', from: today };
  const move = makeMove('2027-04-10', '2027-04-11', '12:00');

  it('новое занятие остаётся на своём дне, а не уезжает с переносом', () => {
    const result = change([call, reading], [move]);
    expect(result.getMarks('2027-04-10')).toEqual([['Чтение', '20:15', null]]);
    expect(result.getDay('2027-04-10')?.state).toBe('planned');
    expect(result.getMarks('2027-04-11')).toEqual([['Созвон', '12:00', null]]);
  });

  it('новое занятие не пропадает в день, на который перенесли другое', () => {
    expect(change([call, sunday], [move]).getMarks('2027-04-11')).toEqual([
      ['Бег', '09:00', null],
      ['Созвон', '12:00', null],
    ]);
  });

  it('то же занятие на новом дне отмечают отдельно', () => {
    const result = change([{ ...call, weekdays: [6, 7] }], [move]);
    const ids = result.getDay('2027-04-11')?.activities.map(({ id }) => id);
    expect(new Set(ids).size).toBe(2);
  });

  it('отметка перенесённого занятия остаётся за ним', () => {
    const moved = makeMove('2027-04-10', today, '12:00');
    const before = makeScheduleGoal({ rules: [{ ...call, from: '2027-04-04' }] });
    const entries = [moved, makeEntry(today, { quality: 'bad' })];
    const result = change([{ ...call, from: '2027-04-04' }, reading], entries, before);
    expect(result.getMarks(today)).toEqual([
      ['Созвон', '12:00', 'bad'],
      ['Чтение', '20:15', null],
    ]);
  });

  it('«Не учитывать» не распространяется на занятие, которое добавили потом', () => {
    const result = change([call, reading], [makeEntry(today, { status: 'excused' })]);
    expect(result.isFromTomorrow).toBe(false);
    expect(result.getMarks(today)).toEqual([['Чтение', '20:15', null]]);
  });
});

it('отметка вне плана достаётся одному занятию, даже если добавили два', () => {
  const before = makeScheduleGoal({ rules: [{ ...call, weekdays: [1] }] });
  const entries = [makeEntry(today, { quality: 'good' })];
  const result = change([{ ...call, weekdays: [1, 6] }, reading], entries, before);
  expect(result.getMarks(today)).toEqual([
    ['Созвон', '18:00', 'good'],
    ['Чтение', '20:15', null],
  ]);
});

it('занятия поменялись днями, а в прошлом называются как раньше', () => {
  const other = makeRule({ id: 'other', name: 'Бег', weekdays: [7], time: '18:00' });
  const before = makeScheduleGoal({ rules: [call, other] });
  const result = change([{ ...call, weekdays: [7] }, { ...other, weekdays: [6] }], [], before);
  expect(result.getMarks('2027-03-27')).toEqual([['Созвон', '18:00', null]]);
  expect(result.getMarks('2027-03-28')).toEqual([['Бег', '18:00', null]]);
  expect(result.getMarks('2027-04-10')).toEqual([['Бег', '18:00', null]]);
});

it('отметки двух занятий без названий не сливаются, если у одного изменилось время', () => {
  const first = makeRule({ id: 'a', weekdays: [6], time: '18:00' });
  const second = makeRule({ id: 'b', weekdays: [6], time: '18:00' });
  const entry = makeEntry(today, {
    activities: [
      { id: 'a', time: '18:00', mark: 'medium' },
      { id: 'b', time: '18:00', mark: 'fine' },
    ],
  });
  const before = makeScheduleGoal({ rules: [first, second] });
  expect(change([first, { ...second, time: '19:00' }], [entry], before).getMarks(today)).toEqual([
    [undefined, '18:00', 'medium'],
    [undefined, '19:00', 'fine'],
  ]);
});
