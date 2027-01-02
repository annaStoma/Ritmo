import { describe, expect, it } from 'vitest';
import { createDayForm, getRatedActivities, parseDayForm, type DayForm } from '../pages/day/dayForm';
import { parseAppData, serializeAppData } from '../storage/appDataJson';
import { getGoalDays } from './days';
import { markDays, saveEntry } from './entries';
import { getSavingsMetrics, getScheduleMetrics } from './metrics';
import { isMoveLocked } from './moves';
import { getSessions } from './sessions';
import { makeEntry, makeRule, makeSavingsGoal, makeScheduleGoal } from './testing';
import type { AppData, DayEntry } from './types';

const today = '2027-04-03'; // суббота
const tomorrow = '2027-04-04';
const goal = makeScheduleGoal({
  start: '2027-04-01',
  end: '2027-04-30',
  rules: [
    makeRule({ id: 'call', name: 'Созвон', weekdays: [6], time: '18:00' }),
    makeRule({ id: 'reading', name: 'Чтение', weekdays: [6], time: '20:15' }),
  ],
});

function save(entries: DayEntry[], patch: Partial<DayForm>, now = today): DayEntry[] {
  const day = getGoalDays(goal, entries, now).find(({ date }) => date === today);
  if (!day) throw new Error('Нет дня');
  const activities = getRatedActivities(goal, entries, day, now);
  const form = { ...createDayForm(goal, day, now), ...patch };
  const result = parseDayForm(form, { goal, date: today, entries, id: 'e', activities });
  if (result.errors) throw new Error(JSON.stringify(result.errors));
  return saveEntry({ version: 1, periods: [], goals: [goal], entries }, result.entry).entries;
}
const getDay = (entries: DayEntry[], date: string, now = today) =>
  getGoalDays(goal, entries, now).find((day) => day.date === date);
const getMarks = (entries: DayEntry[], date: string) =>
  getDay(entries, date)?.activities.map(({ name, mark }) => [name, mark]);

describe('часть занятий дня уже отмечена', () => {
  const done = save([], { status: 'done', marks: { call: 'good' } });
  const moved = save(done, { status: 'moved', moveDate: tomorrow, moveTime: '12:00' });

  it('переносятся только остальные, отметка не пропадает', () => {
    expect(getMarks(moved, today)).toEqual([['Созвон', 'good']]);
    expect(getDay(moved, today)?.state).toBe('good');
    expect(getMarks(moved, tomorrow)).toEqual([['Чтение', null]]);
    const count = (entries: DayEntry[]) => getScheduleMetrics(getGoalDays(goal, entries, today));
    expect(count(moved)).toMatchObject({ done: 1, totalPlanned: count(done).totalPlanned });
  });

  it('не учитывать тоже можно только остальные', () => {
    const entries = save(done, { status: 'excused' });
    expect(getMarks(entries, today)).toEqual([['Созвон', 'good']]);
    expect(getScheduleMetrics(getGoalDays(goal, entries, today))).toMatchObject({
      done: 1,
      excused: 1,
      scheduled: 8,
      totalPlanned: 7,
    });
  });

  it('оценку можно изменить, а перенос остаётся', () => {
    const entries = save(moved, { marks: { call: 'bad' } });
    expect(getMarks(entries, today)).toEqual([['Созвон', 'bad']]);
    expect(getMarks(entries, tomorrow)).toEqual([['Чтение', null]]);
  });

  it('перенос можно вернуть в план или отметить занятие на прежнем дне', () => {
    const back = save(moved, { status: 'done' });
    expect(getMarks(back, today)).toEqual([['Созвон', 'good'], ['Чтение', null]]);
    expect(getDay(back, tomorrow)?.state).toBe('none');
    const all = save(moved, { status: 'moved', marks: { call: 'good', reading: 'fine' } });
    expect(all[0]?.movedTo).toBeUndefined();
    expect(getMarks(all, today)).toEqual([['Созвон', 'good'], ['Чтение', 'fine']]);
  });

  it('перенос нельзя менять, когда новый день отмечен', () => {
    const entries = [...moved, makeEntry(tomorrow, { quality: 'good' })];
    expect(moved[0] && isMoveLocked(moved[0], entries)).toBe(true);
  });

  it('сохраняется и читается без потерь', () => {
    const data: AppData = { version: 1, periods: [], goals: [goal], entries: moved };
    expect(parseAppData(serializeAppData(data))).toEqual(data);
  });
});

describe('ни одно занятие ещё не отмечено', () => {
  const choice = { status: 'moved', moveDate: tomorrow, moveTime: '20:15' } as const;
  const moved = save([], { ...choice, taken: ['reading'] });

  it('переносится только выбранное, второе остаётся в плане', () => {
    expect(getMarks(moved, today)).toEqual([['Созвон', null]]);
    expect(getDay(moved, today)?.state).toBe('planned');
    expect(getMarks(moved, tomorrow)).toEqual([['Чтение', null]]);
  });

  it('оба занятия входят в прогресс, где бы их ни сделали', () => {
    const before = getScheduleMetrics(getGoalDays(goal, [], today));
    const marked = save(moved, { marks: { call: 'good' } });
    const all = [...marked, makeEntry(tomorrow, { quality: 'good' })];
    const count = (entries: DayEntry[]) =>
      getScheduleMetrics(getGoalDays(goal, entries, tomorrow));
    expect(count(moved).totalPlanned).toBe(before.totalPlanned);
    expect(count(marked)).toMatchObject({ done: 1, totalPlanned: before.totalPlanned });
    expect(count(all)).toMatchObject({ done: 2, totalPlanned: before.totalPlanned });
    expect(count(all).progress).toBeCloseTo(2 / before.totalPlanned);
  });

  it('выбранное можно изменить, а весь день переносится как раньше', () => {
    const other = save(moved, { taken: ['call'] });
    expect(getMarks(other, today)).toEqual([['Чтение', null]]);
    const whole = save([], choice);
    expect(whole[0]?.taken).toBeUndefined();
    expect(getDay(whole, today)?.state).toBe('moved');
    expect(getMarks(whole, tomorrow)).toHaveLength(2);
  });

  it('работает и для будущего дня', () => {
    const entries = save([], { ...choice, taken: ['call'] }, '2027-04-02');
    expect(getMarks(entries, tomorrow)).toEqual([['Созвон', null]]);
  });

  it('не учитывать можно одно занятие, но хотя бы одно нужно выбрать', () => {
    const entries = save([], { status: 'excused', taken: ['call'] });
    expect(getMarks(entries, today)).toEqual([['Чтение', null]]);
    expect(() => save([], { ...choice, taken: [] })).toThrow('Выберите хотя бы одно занятие');
  });
});

it('«Не было» для нескольких дней получает и занятие, оставшееся после переноса', () => {
  const entry = makeEntry(today, {
    status: 'moved',
    movedTo: { date: tomorrow, time: '12:00' },
    taken: [{ id: 'call', name: 'Созвон', time: '18:00' }],
  });
  expect(getDay([entry], today, '2027-04-05')?.state).toBe('unmarked');
  const pending = [{ id: 'reading', name: 'Чтение', time: '20:15' }];
  const data: AppData = { version: 1, periods: [], goals: [goal], entries: [entry] };
  const { entries } = markDays(data, [{ goalId: 'goal', date: today, pending }], 'missed', () => 'n');
  expect(getMarks(entries, today)).toEqual([['Чтение', 'missed']]);
  expect(getMarks(entries, tomorrow)).toEqual([['Созвон', null]]);
});

describe('взносы', () => {
  const getUnmarked = (savings: ReturnType<typeof makeSavingsGoal>, entries: DayEntry[]) =>
    getSessions([savings], entries, today).unmarked.map(({ day }) => day.date);

  it('не ждём за время до создания цели', () => {
    const savings = makeSavingsGoal({ dayOfMonth: 1, plannedFrom: '2027-03-15' });
    expect(getUnmarked(savings, [])).toEqual(['2027-04-01']);
  });

  it('не ждём, когда собрана вся сумма, а сделанные остаются', () => {
    const savings = makeSavingsGoal({ dayOfMonth: 1, targetAmount: 1000 });
    const entries = ['2027-01-01', '2027-02-01'].map((date) => makeEntry(date, { amount: 500 }));
    expect(getUnmarked(savings, entries)).toEqual([]);
    const days = getGoalDays(savings, entries, today);
    expect(days.filter(({ planned }) => planned).map(({ date }) => date)).toEqual([
      '2027-01-01',
      '2027-02-01',
    ]);
    expect(getSavingsMetrics(savings, days).contributionsDone).toBe(2);
    expect(getUnmarked(savings, entries.slice(1))).toHaveLength(3);
  });
});
