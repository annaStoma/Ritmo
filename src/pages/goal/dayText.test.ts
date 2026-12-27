import { expect, it } from 'vitest';
import { getGoalDays } from '../../domain/days';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal } from '../../domain/testing';
import type { DayEntry, Goal } from '../../domain/types';
import { describeDay, formatShortAmount, getCellNote } from './dayText';

function describeOn(date: string, entries: DayEntry[] = [], goal: Goal = makeScheduleGoal()) {
  const day = getGoalDays(goal, entries, '2027-03-31').find((item) => item.date === date);
  if (!day) throw new Error(date);
  return [describeDay(goal, day), getCellNote(day)];
}

it('описывает день для скринридера и клетки', () => {
  expect(describeOn('2027-03-31')).toEqual(['среда, 31 марта, запланировано, 19:00, сегодня', '']);
  expect(describeOn('2027-03-30')).toEqual(['вторник, 30 марта, нет плана', '']);
  expect(describeOn('2027-03-29', [makeEntry('2027-03-29', { quality: 'good' })])).toEqual([
    'понедельник, 29 марта, отлично',
    '',
  ]);
  expect(describeOn('2027-03-30', [makeEntry('2027-03-30', { quality: 'bad' })])[0]).toBe(
    'вторник, 30 марта, плохо, вне плана',
  );
  expect(describeOn('2027-04-02', [makeMove('2027-04-02', '2027-04-03')])).toEqual([
    'пятница, 2 апреля, перенесено, на 3 апреля',
    '',
  ]);
  expect(
    describeOn('2027-02-28', [makeEntry('2027-02-28', { amount: 500 })], makeSavingsGoal()),
  ).toEqual(['воскресенье, 28 февраля, взнос сделан, 500\u00a0€', '500']);
});

it('перечисляет все занятия дня', () => {
  const make = (time: string) =>
    makeScheduleGoal({
      rules: [
        makeRule({ name: 'Силовая' }),
        makeRule({ id: 'cardio', name: 'Кардио', weekdays: [3], time }),
      ],
    });
  expect(describeOn('2027-04-07', [], make('18:00'))[0]).toBe(
    'среда, 7 апреля, запланировано, Кардио 18:00, Силовая 19:00',
  );
  expect(describeOn('2027-04-07', [], make('19:00'))[0]).toBe(
    'среда, 7 апреля, запланировано, Силовая + Кардио, 19:00',
  );
});

it('сокращает большие суммы', () => {
  expect([500, 9999.6, 15000, 1_200_000].map(formatShortAmount)).toEqual(['500', '10000', '15к', '1,2м']);
});
