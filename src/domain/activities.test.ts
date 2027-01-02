import { describe, expect, it } from 'vitest';
import { getGoalDays, isPartlyMarked } from './days';
import { markDays } from './entries';
import { getOverallMark } from './marks';
import { getActivityMetrics, getScheduleMetrics } from './metrics';
import { getMonths } from './months';
import { getMissedInWeek } from './moves';
import { getSessions } from './sessions';
import { makeEntry, makeRule, makeScheduleGoal } from './testing';
import type { DayEntry, Mark } from './types';

// Понедельник и вторник, в оба дня силовая и кардио
const [monday, tuesday] = ['2027-03-29', '2027-03-30'];
const range = { start: monday, end: tuesday };
const rules = [
  makeRule({ id: 'strength', name: 'Силовая', weekdays: [1, 2], time: '08:00' }),
  makeRule({ id: 'cardio', name: 'Кардио', weekdays: [1, 2], time: '19:00' }),
];
const goal = makeScheduleGoal({ ...range, rules });

function mark(date: string, strength: Mark | null, cardio: Mark | null): DayEntry {
  const activities = [
    ...(strength ? [{ id: 'strength', name: 'Силовая', time: '08:00', mark: strength }] : []),
    ...(cardio ? [{ id: 'cardio', name: 'Кардио', time: '19:00', mark: cardio }] : []),
  ];
  const isDone = activities.some((item) => item.mark !== 'missed');
  return makeEntry(date, { status: isDone ? 'done' : 'missed', activities });
}

const getDays = (entries: DayEntry[], today: string = tuesday) => getGoalDays(goal, entries, today);

describe('несколько занятий в день', () => {
  it('у каждого своя оценка, и обе входят в прогресс', () => {
    const days = getDays([mark(monday, 'medium', 'good')]);
    const metrics = getScheduleMetrics(days);
    expect(days[0]?.state).toBe('fine');
    expect(metrics).toMatchObject({ done: 2, counted: 2, ahead: 2, totalPlanned: 4, scheduled: 4 });
    expect(metrics.progress).toBeCloseTo(1.6 / 4, 10);
  });

  it('пропущенное занятие не считается сделанным', () => {
    const days = getDays([mark(monday, 'good', 'missed')]);
    expect(getScheduleMetrics(days)).toMatchObject({ done: 1, counted: 2, regularity: 0.5 });
    expect(getMonths(days, tuesday, tuesday.slice(0, 4)).find(({ isCurrent }) => isCurrent)).toMatchObject({ done: 1, planned: 4 });
  });

  it('показатели есть у каждого занятия', () => {
    const entries = [mark(monday, 'medium', 'good'), mark(tuesday, 'missed', 'good')];
    expect(getActivityMetrics(getDays(entries))).toEqual([
      { name: 'Силовая', done: 1, total: 2, progress: 0.3 },
      { name: 'Кардио', done: 2, total: 2, progress: 1 },
    ]);
    const single = makeScheduleGoal({ ...range, rules: rules.slice(0, 1) });
    expect(getActivityMetrics(getGoalDays(single, [], tuesday))).toEqual([]);
  });

  it('прежняя общая оценка относится ко всем занятиям', () => {
    const days = getDays([makeEntry(monday, { quality: 'fine' })]);
    expect(days[0]?.activities.map((item) => item.mark)).toEqual(['fine', 'fine']);
  });

  it('пока отмечена только часть, день остаётся в напоминании', () => {
    const entries = [mark(monday, 'good', null)];
    const [day] = getDays(entries);
    expect(day?.state).toBe('unmarked');
    expect(day && isPartlyMarked(day)).toBe(true);
    expect(getScheduleMetrics(getDays(entries))).toMatchObject({ done: 1, unmarked: 1 });
    expect(getSessions([goal], entries, tuesday).unmarked.map(({ name }) => name)).toEqual(['Кардио']);
    // Перенос стёр бы готовую отметку
    expect(getMissedInWeek(goal, entries, tuesday, tuesday)).toEqual([]);
    expect(getDays(entries, monday)[0]?.state).toBe('planned');
  });

  it('групповая отметка дополняет день и не меняет готовую оценку', () => {
    const data = { version: 2 as const, goals: [goal], entries: [mark(monday, 'good', null)] };
    const pending = [{ id: 'cardio', name: 'Кардио', time: '19:00' }];
    const day = { goalId: 'goal', date: monday, pending };
    expect(markDays(data, [day], 'missed', () => 'new').entries).toEqual([mark(monday, 'good', 'missed')]);
    expect(markDays(data, [day], 'excused', () => 'new').entries).toEqual(data.entries);
  });

  it('если занятия в плане уже другие, отметки остаются', () => {
    const changed = { ...goal, rules: [makeRule({ id: 'new', weekdays: [1, 2] })] };
    const [day] = getGoalDays(changed, [mark(monday, 'bad', 'good')], tuesday);
    expect(day?.activities.map((item) => item.mark)).toEqual(['bad', 'good']);
  });
});

it('общая оценка ближе всего к средней', () => {
  expect(getOverallMark(['good', 'missed'])).toBe('medium');
  expect(getOverallMark(['bad', 'missed'])).toBe('bad');
  expect(getOverallMark(['missed', 'missed'])).toBe('missed');
  expect(getOverallMark(['fine'])).toBe('fine');
});
