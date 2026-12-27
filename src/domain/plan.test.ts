import { describe, expect, it } from 'vitest';
import { buildPlan } from './plan';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal, summerRule } from './testing';

describe('расписание', () => {
  it('ставит занятия по дням недели', () => {
    const goal = makeScheduleGoal({ start: '2027-03-29', end: '2027-04-04' });
    expect([...buildPlan(goal, []).keys()]).toEqual(['2027-03-29', '2027-03-31', '2027-04-02']);
  });

  it('летом заменяет основное расписание, а не добавляет к нему', () => {
    const plan = buildPlan(makeScheduleGoal({ rules: [makeRule(), summerRule] }), []);
    expect(plan.size).toBe(171);
    expect(plan.get('2027-05-31')).toMatchObject({ time: '19:00', minutes: 60 });
    expect(plan.get('2027-06-01')).toMatchObject({ time: '08:00', minutes: 45 });
    expect(plan.has('2027-06-02')).toBe(false); // среда есть только в основном
    expect(plan.has('2027-08-31')).toBe(true);
    expect(plan.get('2027-09-01')).toMatchObject({ time: '19:00', minutes: 60 });
  });

  it('учитывает 29 февраля', () => {
    const range = { start: '2028-02-28', end: '2028-03-01' };
    const rules = [makeRule({ weekdays: [2], from: range.start, to: range.end })];
    expect([...buildPlan(makeScheduleGoal({ ...range, rules }), []).keys()]).toEqual(['2028-02-29']);
  });

  it('без правил ничего не планирует', () => {
    expect(buildPlan(makeScheduleGoal({ rules: [] }), []).size).toBe(0);
  });
});

describe('взносы', () => {
  it('переносит 31-е число на последний день короткого месяца', () => {
    const dates = [...buildPlan(makeSavingsGoal(), []).keys()];
    expect(dates).toHaveLength(12);
    expect(dates.slice(0, 4)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });

  it('в високосном году ставит февральский взнос на 29-е', () => {
    const goal = makeSavingsGoal({ start: '2028-02-01', end: '2028-02-29', dayOfMonth: 30 });
    expect([...buildPlan(goal, []).keys()]).toEqual(['2028-02-29']);
  });

  it('не выходит за срок цели', () => {
    const goal = makeSavingsGoal({ start: '2027-01-15', end: '2027-03-10', dayOfMonth: 10 });
    expect([...buildPlan(goal, []).keys()]).toEqual(['2027-02-10', '2027-03-10']);
  });
});

describe('перенос', () => {
  const goal = makeScheduleGoal();

  it('убирает занятие с исходного дня и ставит на новый с той же длительностью', () => {
    const plan = buildPlan(goal, [makeMove('2027-04-02', '2027-04-03', '11:30')]);
    expect(plan.size).toBe(buildPlan(goal, []).size);
    expect(plan.has('2027-04-02')).toBe(false);
    expect(plan.get('2027-04-03')).toEqual({
      date: '2027-04-03',
      time: '11:30',
      minutes: 60,
      movedFrom: '2027-04-02',
    });
  });

  it('работает для занятия, которое перенесли дважды', () => {
    const entries = [makeMove('2027-04-02', '2027-04-03'), makeMove('2027-04-03', '2027-04-04')];
    const plan = buildPlan(goal, entries);
    expect(plan.has('2027-04-03')).toBe(false);
    expect(plan.get('2027-04-04')).toMatchObject({ minutes: 60, movedFrom: '2027-04-03' });
  });

  it('берёт длительность исходного дня, даже если на новом действует другое правило', () => {
    const plan = buildPlan(makeScheduleGoal({ rules: [makeRule(), summerRule] }), [
      makeMove('2027-05-31', '2027-06-02'),
    ]);
    expect(plan.get('2027-06-02')?.minutes).toBe(60);
  });

  it('не смотрит на отметки других целей', () => {
    const other = { ...makeMove('2027-04-02', '2027-04-03'), goalId: 'other' };
    expect(buildPlan(goal, [other, makeEntry('2027-04-05')]).has('2027-04-02')).toBe(true);
  });
});
