import type {
  DatesGoal,
  DayEntry,
  ISODate,
  SavingsGoal,
  ScheduleGoal,
  ScheduleRule,
} from './types';

/** Заготовки для тестов. */
export function makeRule(patch: Partial<ScheduleRule> = {}): ScheduleRule {
  return {
    id: 'base',
    type: 'base',
    weekdays: [1, 3, 5],
    time: '19:00',
    from: '2027-01-01',
    to: '2027-12-31',
    ...patch,
  };
}

export const summerRule = makeRule({
  id: 'summer',
  type: 'override',
  weekdays: [1, 2, 4, 6],
  time: '08:00',
  from: '2027-06-01',
  to: '2027-08-31',
});

export function makeScheduleGoal(patch: Partial<ScheduleGoal> = {}): ScheduleGoal {
  return {
    id: 'goal',
    kind: 'schedule',
    name: 'Тело',
    color: 'orange',
    start: '2027-01-01',
    end: '2027-12-31',
    rules: [makeRule()],
    ...patch,
  };
}

export function makeSavingsGoal(patch: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: 'goal',
    kind: 'savings',
    name: 'Подушка',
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

export function makeDatesGoal(patch: Partial<DatesGoal> = {}): DatesGoal {
  return {
    id: 'goal',
    kind: 'dates',
    name: 'Ботокс',
    color: 'purple',
    start: '2027-01-01',
    end: '2027-12-31',
    dates: [
      { date: '2027-02-10', time: 'allDay' },
      { date: '2027-08-12', time: '14:00' },
    ],
    ...patch,
  };
}
