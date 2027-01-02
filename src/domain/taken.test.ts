import { describe, expect, it } from 'vitest';
import {
  createDayForm,
  getRatedActivities,
  isItemLocked,
  parseDayForm,
  type ItemForm,
} from '../pages/day/dayForm';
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

type Items = Record<string, Partial<ItemForm>>;

function save(entries: DayEntry[], items: Items, now = today): DayEntry[] {
  const day = getGoalDays(goal, entries, now).find(({ date }) => date === today);
  if (!day) throw new Error('Нет дня');
  const activities = getRatedActivities(goal, entries, day, now);
  const form = createDayForm(goal, day, now, activities);
  for (const [id, patch] of Object.entries(items)) form.items[id] = { ...form.items[id]!, ...patch };
  const result = parseDayForm(form, { goal, date: today, entries, id: 'e', activities });
  if (result.errors) throw new Error(JSON.stringify(result.errors));
  return saveEntry({ version: 2, goals: [goal], entries }, result.entry).entries;
}
const getDay = (entries: DayEntry[], date: string, now = today) =>
  getGoalDays(goal, entries, now).find((day) => day.date === date);
const getMarks = (entries: DayEntry[], date: string) =>
  getDay(entries, date)?.activities.map(({ name, mark }) => [name, mark]);

const toTomorrow = { choice: 'moved', moveDate: tomorrow } as const;
const count = (entries: DayEntry[], now = today) =>
  getScheduleMetrics(getGoalDays(goal, entries, now));
const planned = count([]).totalPlanned;

describe('у каждого занятия дня своя отметка', () => {
  const done = save([], { call: { choice: 'good' } });
  const moved = save(done, { reading: toTomorrow });

  it('одно отмечено, второе перенесено', () => {
    expect(getMarks(moved, today)).toEqual([['Созвон', 'good']]);
    expect(getDay(moved, today)?.state).toBe('good');
    expect(getMarks(moved, tomorrow)).toEqual([['Чтение', null]]);
    expect(count(moved)).toMatchObject({ done: 1, totalPlanned: planned });
    expect(count([...moved, makeEntry(tomorrow, { quality: 'good' })], tomorrow)).toMatchObject({
      done: 2,
      totalPlanned: planned,
    });
  });

  it('можно перенести одно, а второе оставить в плане', () => {
    const entries = save([], { reading: toTomorrow });
    expect(getMarks(entries, today)).toEqual([['Созвон', null]]);
    expect(getDay(entries, today)?.state).toBe('planned');
    expect(getDay(entries, tomorrow)?.planned?.time).toBe('20:15');
  });

  it('можно перенести на разные дни или на один', () => {
    const apart = save([], { call: toTomorrow, reading: { choice: 'moved', moveDate: '2027-04-05' } });
    expect(getMarks(apart, tomorrow)).toEqual([['Созвон', null]]);
    expect(getMarks(apart, '2027-04-05')).toEqual([['Чтение', null]]);
    expect(getDay(apart, today)?.state).toBe('moved');
    const together = save([], { call: toTomorrow, reading: toTomorrow });
    expect(getMarks(together, tomorrow)).toEqual([['Созвон', null], ['Чтение', null]]);
    for (const entries of [apart, together]) expect(count(entries).totalPlanned).toBe(planned);
  });

  it('одно перенести, второе не учитывать', () => {
    const entries = save([], { call: toTomorrow, reading: { choice: 'excused' } });
    expect(getDay(entries, today)?.state).toBe('excused');
    expect(getMarks(entries, tomorrow)).toEqual([['Созвон', null]]);
    expect(count(entries)).toMatchObject({ excused: 1, scheduled: planned, totalPlanned: planned - 1 });
  });

  it('не учитывать можно только одно', () => {
    const entries = save(done, { reading: { choice: 'excused' } });
    expect(getMarks(entries, today)).toEqual([['Созвон', 'good']]);
    expect(count(entries)).toMatchObject({ done: 1, excused: 1, totalPlanned: planned - 1 });
  });

  it('комментарий свой у каждого, в том числе у перенесённого', () => {
    const entries = save([], {
      call: { choice: 'fine', comment: ' Времена ' },
      reading: { ...toTomorrow, comment: 'Не было сил' },
    });
    expect(entries[0]?.activities?.[0]?.comment).toBe('Времена');
    expect(entries[0]?.taken?.[0]?.comment).toBe('Не было сил');
    // Повторное сохранение без правок ничего не меняет
    expect(save(entries, {})).toEqual(entries);
  });

  it('одно занятие меняется или сбрасывается, второе остаётся', () => {
    const entries = save(moved, { call: { choice: 'bad' } });
    expect(getMarks(entries, today)).toEqual([['Созвон', 'bad']]);
    expect(getMarks(entries, tomorrow)).toEqual([['Чтение', null]]);
    const back = save(moved, { reading: { choice: null } });
    expect(getMarks(back, today)).toEqual([['Созвон', 'good'], ['Чтение', null]]);
    expect(getDay(back, tomorrow)?.state).toBe('none');
  });

  it('заблокировано только то занятие, чей новый день уже отмечен', () => {
    const entries = [...moved, makeEntry(tomorrow, { quality: 'good' })];
    const day = getDay(entries, today)!;
    expect(isItemLocked(day, entries, 'reading')).toBe(true);
    expect(isItemLocked(day, entries, 'call')).toBe(false);
    expect(moved[0] && isMoveLocked(moved[0], entries)).toBe(true);
    expect(getMarks(save(entries, { call: { choice: 'bad' } }), today)).toEqual([['Созвон', 'bad']]);
  });

  it('работает и для будущего дня, а без даты перенос не сохранить', () => {
    expect(getMarks(save([], { call: toTomorrow }, '2027-04-02'), tomorrow)).toEqual([['Созвон', null]]);
    expect(() => save([], { call: { choice: 'moved' } })).toThrow('Выберите дату');
    expect(() => save([], {})).toThrow('Выберите один из вариантов');
  });

  it('весь перенесённый раньше день раскладывается по занятиям', () => {
    const whole = makeEntry(today, { id: 'e', status: 'moved', movedTo: { date: tomorrow, time: '12:00' } });
    const entries = save([whole], { call: { choice: 'good' } });
    expect(getMarks(entries, today)).toEqual([['Созвон', 'good']]);
    expect(getMarks(entries, tomorrow)).toEqual([['Чтение', null]]);
    expect(getDay(entries, tomorrow)?.planned?.time).toBe('12:00');
  });

  it('сохраняется без потерь, а прежний общий перенос читается', () => {
    const data: AppData = { version: 2, goals: [goal], entries: moved };
    expect(parseAppData(serializeAppData(data))).toEqual(data);
    const { movedTo, ...activity } = moved[0]!.taken![0]!;
    const old = { ...data, entries: [{ ...moved[0], movedTo, taken: [activity] }] };
    expect(parseAppData(JSON.stringify(old))).toEqual(data);
  });
});

it('«Не было» для нескольких дней получает и занятие, оставшееся после переноса', () => {
  const entry = makeEntry(today, {
    status: 'moved',
    taken: [
      { id: 'call', name: 'Созвон', time: '18:00', movedTo: { date: tomorrow, time: '12:00' } },
    ],
  });
  expect(getDay([entry], today, '2027-04-05')?.state).toBe('unmarked');
  const pending = [{ id: 'reading', name: 'Чтение', time: '20:15' }];
  const data: AppData = { version: 2, goals: [goal], entries: [entry] };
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
