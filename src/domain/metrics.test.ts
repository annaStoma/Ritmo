import { describe, expect, it } from 'vitest';
import { getGoalDays } from './days';
import { getSavingsMetrics, getScheduleMetrics } from './metrics';
import { buildPlan } from './plan';
import { saveSchedule } from './rules';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal, summerRule } from './testing';
import type { DayEntry, Quality, ScheduleGoal } from './types';

const today = '2027-03-31';
const percent = (value: number | null) => (value === null ? null : Math.round(value * 100));
const measure = (goal: ScheduleGoal, entries: DayEntry[], now = today) =>
  getScheduleMetrics(getGoalDays(goal, entries, now));

describe('метрики по расписанию', () => {
  const goal = makeScheduleGoal({ rules: [makeRule(), summerRule] });
  const past = [...buildPlan(goal, []).keys()].filter((date) => date < today);

  // 20 отлично, 8 средне, 5 плохо, 4 пропущено, последний день не отмечен
  const entries = past.slice(0, 37).map((date, index) => {
    if (index >= 33) return makeEntry(date, { status: 'missed' });
    const quality = index < 20 ? 'good' : index < 28 ? 'medium' : 'bad';
    return makeEntry(date, { quality });
  });

  it('совпадают с проверочным примером', () => {
    const metrics = measure(goal, entries);
    expect(past).toHaveLength(38);
    expect(metrics).toMatchObject({ counted: 38, done: 33, unmarked: 1, totalPlanned: 171 });
    expect(percent(metrics.regularity)).toBe(87);
    expect(percent(metrics.progress)).toBe(69);
  });

  it('у каждой оценки свой вес', () => {
    const only = (quality: Quality) => {
      const single = makeScheduleGoal({ start: today, rules: [makeRule()] });
      return measure(single, [makeEntry(today, { quality })]).progress;
    };
    expect((['good', 'fine', 'medium', 'bad'] as const).map(only)).toEqual([1, 0.8, 0.6, 0.3]);
  });

  it('не округляются заранее', () => {
    const metrics = measure(goal, entries);
    expect(metrics.regularity).toBeCloseTo(33 / 38, 10);
    expect(metrics.progress).toBeCloseTo(26.3 / 38, 10);
    expect(metrics.forecast).toBeCloseTo(33 + (33 / 38) * 133, 10);
  });

  it('прошедшие дни без отметки считаются несделанными', () => {
    expect(measure(goal, [])).toMatchObject({ counted: 38, done: 0, unmarked: 38, progress: 0 });
  });

  it('дни «Не учитывать» считаются отдельно, прошедшие и будущие', () => {
    const future = [...buildPlan(goal, []).keys()].find((date) => date > today)!;
    const excused = [past[0]!, future].map((date) => makeEntry(date, { status: 'excused' }));
    expect(measure(goal, excused)).toMatchObject({ excused: 2, totalPlanned: 169, counted: 37 });
  });

  it('после смены расписания прошедшие месяцы считаются по старому', () => {
    // С января три раза в неделю, 15 марта решили заниматься каждый день
    const before = makeScheduleGoal({ rules: [makeRule()] });
    const everyDay = { id: 'slot', weekdays: [1, 2, 3, 4, 5, 6, 7], time: '19:00' };
    const rules = saveSchedule(before, [everyDay], '2027-03-15', () => 'new');
    const after = { ...before, rules };
    const count = (goal: ScheduleGoal, from: string, to: string) =>
      [...buildPlan(goal, []).keys()].filter((date) => from <= date && date <= to).length;

    expect(count(before, '2027-01-01', '2027-02-28')).toBe(25);
    expect(count(after, '2027-01-01', '2027-02-28')).toBe(25);
    expect(count(after, '2027-03-01', '2027-03-14')).toBe(6);
    expect(count(after, '2027-03-15', '2027-03-31')).toBe(17);

    const done = [...buildPlan(before, []).keys()]
      .filter((date) => date < '2027-03-15')
      .map((date) => makeEntry(date, { quality: 'good' }));
    expect(measure(after, done, '2027-03-15')).toMatchObject({ counted: 31, done: 31, progress: 1 });
    expect(measure(after, done, '2027-03-18')).toMatchObject({ counted: 34, done: 31, unmarked: 3 });
  });

  it('пока ничего не прошло, пустые, а не 0% или NaN', () => {
    expect(measure(goal, [], '2027-01-01')).toEqual({
      counted: 0,
      done: 0,
      regularity: null,
      progress: null,
      forecast: null,
      totalPlanned: 171,
      unmarked: 0,
      excused: 0,
    });
  });

  it('если всё пропущено, показывают 0', () => {
    const metrics = measure(goal, [makeEntry('2027-03-29', { status: 'missed' })]);
    expect(metrics).toMatchObject({ regularity: 0, progress: 0, forecast: 0 });
  });

  it('занятие вне плана ничего не меняет', () => {
    const extra = makeEntry('2027-03-30', { quality: 'good' });
    expect(measure(goal, [...entries, extra])).toEqual(measure(goal, entries));
  });

  it('перенос считается один раз, по новому дню', () => {
    const move = makeMove('2027-03-29', '2027-03-30');
    const moved = measure(goal, [...entries, move]);
    expect(moved).toMatchObject({ counted: 38, unmarked: 1, totalPlanned: 171 });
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
    expect(marked.forecast).toBeCloseTo(34 + (34 / 39) * 132, 10);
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
