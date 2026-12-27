import { describe, expect, it } from 'vitest';
import { getGoalDays } from './days';
import { buildPlan } from './plan';
import { getChangeDate, removeRule, saveRules, updateRule, validateRule } from './rules';
import { makeEntry, makeRule, makeScheduleGoal, summerRule } from './testing';
import type { Result, ScheduleRule } from './types';

const today = '2027-03-31';
const goal = makeScheduleGoal();
const base = makeRule();

function unwrap<T, E>(result: Result<T, E>): T {
  if (!result.ok) throw new Error(String(result.error));
  return result.value;
}

const update = (rules: ScheduleRule[], rule: ScheduleRule, changeDate = today) =>
  updateRule(rules, rule, goal, changeDate, 'new');

describe('проверка правила', () => {
  it.each([
    ['noWeekdays', { weekdays: [] }],
    ['badTime', { time: '24:00' }],
    ['badDuration', { durationMin: 0 }],
    ['badDuration', { durationMin: 1441 }],
    ['badDates', { from: '2027-05-02', to: '2027-05-01' }],
    ['outsideGoal', { to: '2028-01-01' }],
  ])('находит ошибку %s', (error, patch) => {
    expect(validateRule(makeRule(patch), [], goal)).toBe(error);
  });

  it('не даёт пересекаться двум заменам, но разрешает замену поверх основного', () => {
    const august = { ...summerRule, id: 'august', from: '2027-08-31', to: '2027-09-10' };
    expect(validateRule(august, [base, summerRule], goal)).toBe('overlap');
    expect(validateRule({ ...august, from: '2027-09-01' }, [base, summerRule], goal)).toBeNull();
  });
});

describe('изменение расписания посреди срока', () => {
  it('заканчивает старое вчера и начинает новое сегодня', () => {
    const rules = unwrap(update([base], { ...base, weekdays: [2, 4], time: '07:00' }));
    expect(rules).toEqual([
      { ...base, to: '2027-03-30' },
      { ...base, id: 'new', weekdays: [2, 4], time: '07:00', from: today },
    ]);
  });

  it('не меняет прошлые дни', () => {
    const entries = [makeEntry('2027-03-26', { quality: 'good' })];
    const getPast = (rules: ScheduleRule[]) =>
      getGoalDays({ ...goal, rules }, entries, today).filter((day) => day.date < today);
    const rules = unwrap(update([base], { ...base, weekdays: [6], durationMin: 90 }));
    expect(getPast(rules)).toEqual(getPast([base]));
  });

  it('начинает новое завтра, если сегодня уже есть отметка', () => {
    const changeDate = getChangeDate(today, true);
    const rules = unwrap(update([base], { ...base, weekdays: [2] }, changeDate));
    expect(rules.map(({ from, to }) => [from, to])).toEqual([
      ['2027-01-01', today],
      ['2027-04-01', '2027-12-31'],
    ]);
    expect(buildPlan({ ...goal, rules }, []).has(today)).toBe(true);
    expect(getChangeDate(today, false)).toBe(today);
  });

  it('не оставляет пропуск, если новое начинается позже', () => {
    const rules = unwrap(update([base], { ...base, weekdays: [2], from: '2027-05-01' }));
    expect(rules.map(({ from, to }) => [from, to])).toEqual([
      ['2027-01-01', '2027-04-30'],
      ['2027-05-01', '2027-12-31'],
    ]);
  });

  it('меняет на месте правило, которое ещё не началось', () => {
    const updated = { ...summerRule, weekdays: [7] };
    expect(unwrap(update([base, summerRule], updated))).toEqual([base, updated]);
    expect(update([base, summerRule], { ...summerRule, from: '2027-03-01' })).toEqual({
      ok: false,
      error: 'changesPast',
    });
  });

  it('меняет на месте название и конец действующего правила', () => {
    const updated = { ...base, name: 'Зал', to: '2027-06-30' };
    expect(unwrap(update([base], updated))).toEqual([updated]);
  });

  it('не даёт изменить прошлое через даты', () => {
    const error = { ok: false, error: 'changesPast' };
    const ended = makeRule({ to: '2027-02-28' });
    expect(update([base], { ...base, to: '2027-02-28' })).toEqual(error);
    expect(update([base], { ...base, from: '2027-02-01' })).toEqual(error);
    expect(update([ended], { ...ended, weekdays: [1] })).toEqual(error);
    expect(update([ended], { ...ended, to: '2027-12-31' })).toEqual(error);
    expect(update([ended], { ...ended, name: 'Зима' }).ok).toBe(true);
  });
});

it('удаляет будущее правило, а действующее заканчивает вчера', () => {
  const rules = [base, summerRule];
  expect(unwrap(removeRule(rules, 'summer', today))).toEqual([base]);
  expect(unwrap(removeRule(rules, 'base', today))).toEqual([{ ...base, to: '2027-03-30' }, summerRule]);
  expect(removeRule([makeRule({ to: '2027-02-28' })], 'base', today).ok).toBe(false);
});

describe('сохранение окна расписания', () => {
  const save = (current: ScheduleRule[], next: ScheduleRule[]) =>
    saveRules(current, next, goal, today, () => 'new');
  const july = { ...summerRule, from: '2027-07-01', to: '2027-07-31' };
  const august = { ...summerRule, id: 'august', from: '2027-08-01', to: '2027-08-31' };

  it('без правок ничего не меняет', () => {
    expect(save([base, summerRule], [base, summerRule])).toEqual({ rules: [base, summerRule], errors: {} });
  });

  it('первые правила могут начинаться в прошлом, а следующие нет', () => {
    const february = { ...summerRule, from: '2027-02-01', to: '2027-02-28' };
    expect(save([], [base, february])).toEqual({ rules: [base, february], errors: {} });
    expect(save([base], [base, february])).toEqual({ rules: [base], errors: { summer: 'changesPast' } });
  });

  it('сразу меняет основное, добавляет одну замену и удаляет другую', () => {
    const { rules, errors } = save([base, july], [{ ...base, time: '07:00' }, august]);
    expect(errors).toEqual({});
    expect(rules).toEqual([
      { ...base, to: '2027-03-30' },
      { ...base, id: 'new', time: '07:00', from: today },
      august,
    ]);
  });

  it('две замены могут поменяться датами', () => {
    const swapped = [
      { ...july, from: august.from, to: august.to },
      { ...august, from: july.from, to: july.to },
    ];
    expect(save([base, july, august], [base, ...swapped])).toEqual({
      rules: [base, swapped[1], swapped[0]],
      errors: {},
    });
  });

  it('показывает ошибки по правилам, а верные правки всё равно считает', () => {
    const { rules, errors } = save(
      [base, july],
      [base, { ...july, weekdays: [] }, { ...august, from: '2027-07-31' }],
    );
    expect(errors).toEqual({ summer: 'noWeekdays', august: 'overlap' });
    expect(rules).toEqual([base, july]);
  });
});
