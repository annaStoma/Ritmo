import type { DayEntry, ISODate, SavingsGoal, ScheduleGoal, ScheduleRule } from './types';

/** Заготовки для тестов. */
export function makeRule(patch: Partial<ScheduleRule> = {}): ScheduleRule {
  return {
    id: 'base',
    type: 'base',
    name: 'Основное',
    weekdays: [1, 3, 5],
    time: '19:00',
    durationMin: 60,
    from: '2027-01-01',
    to: '2027-12-31',
    ...patch,
  };
}

export const summerRule = makeRule({
  id: 'summer',
  type: 'override',
  name: 'Лето',
  weekdays: [1, 2, 4, 6],
  time: '08:00',
  durationMin: 45,
  from: '2027-06-01',
  to: '2027-08-31',
});

export function makeScheduleGoal(patch: Partial<ScheduleGoal> = {}): ScheduleGoal {
  return {
    id: 'goal',
    periodId: 'period',
    kind: 'schedule',
    name: 'Тело',
    title: 'Похудеть и подкачаться',
    color: 'orange',
    start: '2027-01-01',
    end: '2027-12-31',
    activity: 'Силовая и кардио',
    rules: [makeRule()],
    measurements: [],
    ...patch,
  };
}

export function makeSavingsGoal(patch: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: 'goal',
    periodId: 'period',
    kind: 'savings',
    name: 'Подушка',
    title: 'Накопить запас на полгода',
    color: 'green',
    start: '2027-01-01',
    end: '2027-12-31',
    currency: '€',
    targetAmount: 6000,
    monthlyAmount: 500,
    dayOfMonth: 31,
    ...patch,
  };
}

export function makeEntry(date: ISODate, patch: Partial<DayEntry> = {}): DayEntry {
  return { id: `entry-${date}`, goalId: 'goal', date, status: 'done', ...patch };
}

export function makeMove(date: ISODate, to: ISODate, time = '10:00'): DayEntry {
  return makeEntry(date, { status: 'moved', movedTo: { date: to, time } });
}
