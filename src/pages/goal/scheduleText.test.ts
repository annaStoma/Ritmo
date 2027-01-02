import { describe, expect, it } from 'vitest';
import { ALL_DAY } from '../../domain/rules';
import { makeRule, makeSavingsGoal, makeScheduleGoal, summerRule } from '../../domain/testing';
import type { ScheduleRule } from '../../domain/types';
import { describeSchedule, formatDates } from './scheduleText';

describe('расписание словами', () => {
  it('пишет даты только у правил не на весь срок', () => {
    const goal = makeScheduleGoal({ rules: [makeRule(), summerRule] });
    expect(describeSchedule(goal, '2027-03-31')).toEqual([
      'Пн, ср, пт в 19:00',
      'С 1 июня по 31 августа: пн, вт, чт, сб в 08:00',
    ]);
  });

  it('начинает с названия занятия', () => {
    const rules = [
      makeRule({ name: 'Силовая' }),
      makeRule({ id: 'cardio', name: 'кардио', weekdays: [2, 6], from: '2027-04-01' }),
    ];
    expect(describeSchedule(makeScheduleGoal({ rules }), '2027-03-31')).toEqual([
      'Силовая: пн, ср, пт в 19:00',
      'Кардио, с 1 апреля: вт, сб в 19:00',
    ]);
  });

  it('пишет словами каждый день и весь день', () => {
    const describeOne = (patch: Partial<ScheduleRule>) =>
      describeSchedule(makeScheduleGoal({ rules: [makeRule(patch)] }), '2027-03-31')[0];
    const weekdays = [1, 2, 3, 4, 5, 6, 7];
    expect(describeOne({ weekdays, time: ALL_DAY })).toBe('Каждый день, весь день');
    expect(describeOne({ weekdays })).toBe('Каждый день в 19:00');
    expect(describeOne({ time: ALL_DAY })).toBe('Пн, ср, пт, весь день');
  });

  it('не показывает закончившиеся правила', () => {
    const rules = [makeRule({ to: '2027-03-30' }), makeRule({ id: 'new', weekdays: [7, 2], from: '2027-03-31' })];
    expect(describeSchedule(makeScheduleGoal({ rules }), '2027-03-31')).toEqual([
      'Вт, вс в 19:00',
    ]);
    expect(describeSchedule(makeScheduleGoal({ rules }), '2028-01-01')).toEqual(['Расписание закончилось']);
    expect(describeSchedule(makeScheduleGoal({ rules: [] }), '2027-03-31')).toEqual(['Расписания пока нет']);
  });

  it('описывает взносы', () => {
    expect(describeSchedule(makeSavingsGoal(), '2027-03-31')).toEqual([
      '500\u00a0€ каждый месяц, 31-го числа, а в коротком месяце в последний день',
    ]);
  });
});

it('даты срока пишет коротко', () => {
  expect(formatDates({ start: '2027-01-02', end: '2027-01-31' })).toBe('2 – 31 января');
  expect(formatDates({ start: '2027-02-01', end: '2027-03-31' })).toBe('1 февраля – 31 марта');
  expect(formatDates({ start: '2027-02-01', end: '2027-02-01' })).toBe('1 февраля');
  expect(formatDates({ start: '2027-12-01', end: '2028-01-31' })).toBe('1 декабря 2027 – 31 января 2028');
});
