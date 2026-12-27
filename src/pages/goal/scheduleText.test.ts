import { describe, expect, it } from 'vitest';
import { makeRule, makeSavingsGoal, makeScheduleGoal, summerRule } from '../../domain/testing';
import { describeSchedule, formatDuration, normalizeTime } from './scheduleText';

describe('расписание словами', () => {
  it('пишет даты только у правил не на весь срок', () => {
    const goal = makeScheduleGoal({ rules: [makeRule(), summerRule] });
    expect(describeSchedule(goal, '2027-03-31')).toEqual([
      'Пн, ср, пт в 19:00, 60 минут',
      'С 1 июня по 31 августа: пн, вт, чт, сб в 08:00, 45 минут',
    ]);
  });

  it('не показывает закончившиеся правила', () => {
    const rules = [makeRule({ to: '2027-03-30' }), makeRule({ id: 'new', weekdays: [7, 2], from: '2027-03-31' })];
    expect(describeSchedule(makeScheduleGoal({ rules }), '2027-03-31')).toEqual([
      'Вт, вс в 19:00, 60 минут',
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

it('приводит время к виду ЧЧ:ММ', () => {
  expect(['9:30', '930', '9.30', '1930', '7', '19:00'].map(normalizeTime)).toEqual([
    '09:30',
    '09:30',
    '09:30',
    '19:30',
    '07:00',
    '19:00',
  ]);
  expect(normalizeTime('утром')).toBe('утром');
});

it('пишет длительность часами и минутами', () => {
  expect([9465, 120, 45, 0].map(formatDuration)).toEqual(['157 ч 45 мин', '2 ч', '45 мин', '0 мин']);
});
