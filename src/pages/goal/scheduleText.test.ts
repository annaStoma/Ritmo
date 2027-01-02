import { describe, expect, it } from 'vitest';
import { ALL_DAY } from '../../domain/rules';
import { makeRule, makeSavingsGoal, makeScheduleGoal, summerRule } from '../../domain/testing';
import type { ScheduleGoal } from '../../domain/types';
import { describeRule, formatDates, getScheduleLines } from './scheduleText';

describe('строки расписания', () => {
  const today = '2027-03-31';

  it('пишет даты только у правил не на весь срок', () => {
    const goal = makeScheduleGoal({ rules: [makeRule(), summerRule] });
    expect(getScheduleLines(goal, today)).toEqual([
      { mark: '19:00', title: undefined, text: 'пн, ср, пт' },
      { mark: '08:00', title: undefined, text: 'пн, вт, чт, сб · с 1 июня по 31 августа' },
    ]);
  });

  it('название занятия отдельно от дней', () => {
    const cardio = makeRule({ name: 'Кардио', weekdays: [6, 2], from: '2027-04-01' });
    expect(getScheduleLines(makeScheduleGoal({ rules: [cardio] }), today)).toEqual([
      { mark: '19:00', title: 'Кардио', text: 'вт, сб · с 1 апреля' },
    ]);
  });

  it('пишет словами каждый день и весь день', () => {
    const daily = makeRule({ weekdays: [1, 2, 3, 4, 5, 6, 7], time: ALL_DAY });
    expect(getScheduleLines(makeScheduleGoal({ rules: [daily] }), today)).toEqual([
      { mark: 'весь день', title: undefined, text: 'каждый день' },
    ]);
    expect(describeRule(daily)).toBe('каждый день, весь день');
    expect(describeRule(makeRule())).toBe('пн, ср, пт в 19:00');
  });

  it('не показывает закончившиеся правила', () => {
    const rules = [makeRule({ to: '2027-03-30' }), makeRule({ id: 'new', weekdays: [7, 2], from: today })];
    const getTexts = (goal: ScheduleGoal, date: string) =>
      getScheduleLines(goal, date).map(({ text }) => text);
    expect(getTexts(makeScheduleGoal({ rules }), today)).toEqual(['вт, вс']);
    expect(getTexts(makeScheduleGoal({ rules }), '2028-01-01')).toEqual(['Расписание закончилось']);
    expect(getTexts(makeScheduleGoal({ rules: [] }), today)).toEqual(['Расписания пока нет']);
  });

  it('описывает взносы', () => {
    expect(getScheduleLines(makeSavingsGoal(), today)).toEqual([
      {
        mark: '500\u00a0€',
        text: 'каждый месяц, 31-го числа, а в коротком месяце в последний день',
      },
    ]);
  });
});

it('даты срока пишет коротко', () => {
  expect(formatDates({ start: '2027-01-02', end: '2027-01-31' })).toBe('2 – 31 января');
  expect(formatDates({ start: '2027-02-01', end: '2027-03-31' })).toBe('1 февраля – 31 марта');
  expect(formatDates({ start: '2027-02-01', end: '2027-02-01' })).toBe('1 февраля');
  expect(formatDates({ start: '2027-12-01', end: '2028-01-31' })).toBe('1 декабря 2027 – 31 января 2028');
});
