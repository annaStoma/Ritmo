import { describe, expect, it } from 'vitest';
import { getGoalDays } from './days';
import { getSavingsMetrics, getScheduleMetrics } from './metrics';
import { buildPlan } from './plan';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal, summerRule } from './testing';
import type { DayEntry, ScheduleGoal } from './types';

const today = '2027-03-31';
const percent = (value: number | null) => (value === null ? null : Math.round(value * 100));
const measure = (goal: ScheduleGoal, entries: DayEntry[], now = today) =>
  getScheduleMetrics(getGoalDays(goal, entries, now));

describe('метрики по расписанию', () => {
  const goal = makeScheduleGoal({ rules: [makeRule(), summerRule] });
  const past = [...buildPlan(goal, []).keys()].filter((date) => date < today);

  // 20 хорошо, 8 средне, 5 плохо, 4 пропущено, последний день не отмечен
  const entries = past.slice(0, 37).map((date, index) => {
    if (index >= 33) return makeEntry(date, { status: 'missed' });
    const quality = index < 20 ? 'good' : index < 28 ? 'medium' : 'bad';
    return makeEntry(date, { quality, minutes: 50 });
  });

  it('совпадают с проверочным примером', () => {
    const metrics = measure(goal, entries);
    expect(past).toHaveLength(38);
    expect(metrics).toMatchObject({ counted: 37, done: 33, unmarked: 1, totalPlanned: 171 });
    expect(percent(metrics.regularity)).toBe(89);
    expect(percent(metrics.progress)).toBe(73);
    expect(Math.round(metrics.forecast ?? 0)).toBe(152);
    expect(metrics.minutes).toBe(33 * 50);
    expect(metrics.plannedMinutes).toBe(37 * 60);
  });

  it('не округляются заранее', () => {
    const metrics = measure(goal, entries);
    expect(metrics.regularity).toBeCloseTo(33 / 37, 10);
    expect(metrics.progress).toBeCloseTo(27.1 / 37, 10);
    expect(metrics.forecast).toBeCloseTo(33 + (33 / 37) * 133, 10);
  });

  it('без отметок пустые, а не 0% или NaN', () => {
    expect(measure(goal, [])).toEqual({
      counted: 0,
      done: 0,
      regularity: null,
      progress: null,
      minutes: 0,
      plannedMinutes: 0,
      forecast: null,
      totalPlanned: 171,
      unmarked: 38,
    });
  });

  it('если всё пропущено, показывают 0', () => {
    const metrics = measure(goal, [makeEntry('2027-03-29', { status: 'missed' })]);
    expect(metrics).toMatchObject({ regularity: 0, progress: 0, forecast: 0 });
  });

  it('занятие вне плана добавляет только минуты', () => {
    const extra = makeEntry('2027-03-30', { quality: 'good', minutes: 25 });
    const before = measure(goal, entries);
    expect(measure(goal, [...entries, extra])).toEqual({ ...before, minutes: before.minutes + 25 });
  });

  it('перенос считается один раз, по новому дню', () => {
    const move = makeMove('2027-03-29', '2027-03-30');
    const moved = measure(goal, [...entries, move]);
    expect(moved).toMatchObject({ counted: 37, unmarked: 1, totalPlanned: 171 });
    const done = measure(goal, [...entries, move, makeEntry('2027-03-30', { quality: 'good' })]);
    expect(done).toMatchObject({ counted: 38, done: 34, unmarked: 0, totalPlanned: 171 });
  });

  it('«не учитывать» убирает день из всех чисел', () => {
    const excused = ['2027-03-29', '2027-04-02'].map((date) => makeEntry(date, { status: 'excused' }));
    const metrics = measure(goal, [...entries, ...excused]);
    expect(metrics).toMatchObject({ counted: 37, unmarked: 0, totalPlanned: 169 });
    expect(metrics.forecast).toBeCloseTo(33 + (33 / 37) * 132, 10);
  });

  it('сегодняшнее занятие входит в прогноз, пока его не отметили', () => {
    const marked = measure(goal, [...entries, makeEntry(today, { quality: 'good' })]);
    expect(marked.forecast).toBeCloseTo(34 + (34 / 38) * 132, 10);
  });
});

describe('метрики накоплений', () => {
  const goal = makeSavingsGoal();
  const entries = [
    makeEntry('2027-01-31', { amount: 500 }),
    makeEntry('2027-02-28', { amount: 400 }),
  ];
  const measureSavings = (list: DayEntry[], target = goal) =>
    getSavingsMetrics(target, getGoalDays(target, list, today), today);

  it('считают накопленное, взносы и прогноз', () => {
    expect(measureSavings(entries)).toEqual({
      saved: 900,
      remaining: 5100,
      contributionsDone: 2,
      contributionsPlanned: 3,
      forecast: 900 + 10 * 500,
    });
  });

  it('взнос вне плана входит в сумму, но не в число взносов', () => {
    const metrics = measureSavings([...entries, makeEntry('2027-03-10', { amount: 100 })]);
    expect(metrics).toMatchObject({ saved: 1000, contributionsDone: 2 });
  });

  it('остаток не бывает отрицательным', () => {
    expect(measureSavings(entries, makeSavingsGoal({ targetAmount: 800 })).remaining).toBe(0);
  });

  it('без отметок показывают нули и план', () => {
    expect(measureSavings([])).toMatchObject({ saved: 0, contributionsDone: 0, forecast: 5000 });
  });
});
