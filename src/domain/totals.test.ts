import { expect, it } from 'vitest';
import { getGoalDays } from './days';
import { getActivityMetrics, getScheduleMetrics } from './metrics';
import { makeEntry, makeRule, makeScheduleGoal } from './testing';

/** Январь 2027: суббот 5, пятниц 5. Созвон по субботам, чтение по пятницам и субботам */
const goal = makeScheduleGoal({
  start: '2027-01-01',
  end: '2027-01-31',
  rules: [
    makeRule({ id: 'call', name: 'Созвон', weekdays: [6], time: '18:00' }),
    makeRule({ id: 'read', name: 'Чтение', weekdays: [5, 6], time: '20:15' }),
  ],
});
const call = { id: 'call', name: 'Созвон', time: '18:00' };
const read = { id: 'read', name: 'Чтение', time: '20:15' };

it('общий счёт складывается из занятий, и каждое весит одинаково', () => {
  const entries = [
    makeEntry('2027-01-01', { status: 'done', quality: 'good' }),
    makeEntry('2027-01-02', {
      status: 'done',
      activities: [{ ...call, mark: 'medium' }, { ...read, mark: 'missed' }],
    }),
    // Чтение 8 января не отмечено, а 9 января созвон перенесён на 11 и чтение не учитывают
    makeEntry('2027-01-09', {
      status: 'excused',
      taken: [{ ...call, movedTo: { date: '2027-01-11', time: '18:00' } }, read],
    }),
    makeEntry('2027-01-11', { status: 'done', quality: 'good' }),
  ];
  const days = getGoalDays(goal, entries, '2027-01-12');
  const total = getScheduleMetrics(days);
  const parts = getActivityMetrics(days);
  const callPart = parts.find(({ name }) => name === 'Созвон');
  const readPart = parts.find(({ name }) => name === 'Чтение');

  // Созвонов 5, чтений 10, одно чтение не учитывают
  expect(total).toMatchObject({ totalPlanned: 14, done: 3, unmarked: 1, excused: 1, ahead: 9 });
  expect(callPart).toMatchObject({ done: 2, total: 5 });
  expect(readPart).toMatchObject({ done: 1, total: 9 });
  // Отлично, средне и отлично
  expect(total.progress).toBeCloseTo((1 + 0.6 + 1) / 14);
  expect(callPart?.progress).toBeCloseTo((0.6 + 1) / 5);
  expect(readPart?.progress).toBeCloseTo(1 / 9);

  const sum = (pick: (part: (typeof parts)[number]) => number) =>
    parts.reduce((result, part) => result + pick(part), 0);
  expect(sum((part) => part.done)).toBe(total.done);
  expect(sum((part) => part.total)).toBe(total.totalPlanned);
  expect(sum((part) => part.progress * part.total) / total.totalPlanned).toBeCloseTo(
    total.progress ?? 0,
  );
});
