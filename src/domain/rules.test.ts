import { describe, expect, it } from 'vitest';
import { getGoalDays } from './days';
import { buildPlan } from './plan';
import { getChangeDate, getCurrentRules, isScheduleOver, saveSchedule, type Slot } from './rules';
import { makeEntry, makeRule, makeScheduleGoal, summerRule } from './testing';
import type { ScheduleRule } from './types';

const today = '2027-03-31';
const base = makeRule();
const saturday: Slot = { id: 'saturday', weekdays: [6], time: '10:00' };

function save(rules: ScheduleRule[], slots: Slot[], changeDate = today) {
  let count = 0;
  return saveSchedule(makeScheduleGoal({ rules }), slots, changeDate, () => `new${++count}`);
}

describe('сохранение расписания', () => {
  it('первое действует с сегодняшнего дня, а не с начала срока', () => {
    expect(save([], [base, saturday])).toEqual([
      { ...base, id: 'new1', from: today },
      makeRule({ id: 'new2', weekdays: [6], time: '10:00', from: today }),
    ]);
  });

  it('первое действует на весь срок, если он ещё не начался или уже закончился', () => {
    const first = [{ ...base, id: 'new1' }];
    expect(save([], [base], '2026-12-27')).toEqual(first);
    expect(save([], [base], '2028-01-01')).toEqual(first);
  });

  it('без правок ничего не меняет', () => {
    const rules = [base, makeRule({ id: 'saturday', weekdays: [6], time: '10:00' })];
    expect(save(rules, rules)).toEqual(rules);
    expect(save([base], [{ ...base, weekdays: [5, 3, 1] }])).toEqual([base]);
  });

  it('новые дни и время действуют с сегодня, а прежние заканчиваются вчера', () => {
    expect(save([base], [{ ...base, weekdays: [2, 4], time: '07:00' }])).toEqual([
      { ...base, to: '2027-03-30' },
      makeRule({ id: 'new1', weekdays: [2, 4], time: '07:00', from: today }),
    ]);
  });

  it('новое название получает и прежнее правило, без разрыва', () => {
    expect(save([base], [{ ...base, name: ' Силовая ' }])).toEqual([{ ...base, name: 'Силовая' }]);
    expect(save([{ ...base, name: 'Силовая' }], [{ ...base, name: '' }])).toEqual([base]);
    expect(save([base], [base, { ...saturday, name: 'Кардио' }])[1]?.name).toBe('Кардио');
  });

  it('добавленные дни не трогают остальные, а удалённые остаются в прошлом', () => {
    const added = makeRule({ id: 'new1', weekdays: [6], time: '10:00', from: today });
    expect(save([base], [base, saturday])).toEqual([base, added]);
    expect(save([base, added], [saturday])).toEqual([{ ...base, to: '2027-03-30' }, added]);
  });

  it('не путает занятия, у которых совпали дни и время', () => {
    const cardio: Slot = { ...base, id: 'cardio', name: 'Кардио' };
    const added = makeRule({ id: 'new1', name: 'Кардио', from: today });
    expect(save([base], [base, cardio])).toEqual([base, added]);

    const rules = [{ ...base, name: 'Силовая' }, makeRule({ id: 'cardio', name: 'Кардио' })];
    expect(save(rules, rules)).toEqual(rules);
    expect(save(rules, [cardio])).toEqual([{ ...rules[0], to: '2027-03-30' }, rules[1]]);
  });

  it('не меняет прошлые дни', () => {
    const entries = [makeEntry('2027-03-26', { quality: 'good' })];
    const getPast = (rules: ScheduleRule[]) =>
      getGoalDays(makeScheduleGoal({ rules }), entries, today).filter((day) => day.date < today);
    expect(getPast(save([base], [saturday]))).toEqual(getPast([base]));
  });

  it('действует с завтра, если сегодня уже есть отметка', () => {
    expect(getChangeDate(today, false)).toBe(today);
    const rules = save([base], [{ ...base, weekdays: [2] }], getChangeDate(today, true));
    expect(rules.map(({ from, to }) => [from, to])).toEqual([
      ['2027-01-01', today],
      ['2027-04-01', '2027-12-31'],
    ]);
    expect(buildPlan(makeScheduleGoal({ rules }), []).has(today)).toBe(true);
  });

  it('до начала срока меняет всё с первого дня', () => {
    expect(save([base], [saturday], '2026-12-27')).toEqual([
      makeRule({ id: 'new1', weekdays: [6], time: '10:00' }),
    ]);
  });

  it('заканчивает старые замены на часть срока', () => {
    expect(save([base, summerRule], [base])).toEqual([base]);
    const july = '2027-07-01';
    expect(save([base, summerRule], [base], july)).toEqual([base, { ...summerRule, to: '2027-06-30' }]);
  });
});

it('показывает в окне только действующие правила', () => {
  const ended = makeRule({ id: 'ended', to: '2027-02-28' });
  const current = makeRule({ id: 'current', from: '2027-03-01' });
  const goal = makeScheduleGoal({ rules: [ended, current, summerRule] });
  expect(getCurrentRules(goal, today)).toEqual([current]);
  expect(getCurrentRules(goal, '2026-12-27')).toEqual([ended]);
});

it('после конца срока расписание не меняется, но первое создать можно', () => {
  expect(isScheduleOver(makeScheduleGoal(), '2027-12-31')).toBe(false);
  expect(isScheduleOver(makeScheduleGoal(), '2028-01-01')).toBe(true);
  expect(isScheduleOver(makeScheduleGoal({ rules: [] }), '2028-01-01')).toBe(false);
});
