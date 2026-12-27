import { describe, expect, it } from 'vitest';
import { buildPlan } from './plan';
import { makeEntry, makeMove, makeRule, makeSavingsGoal, makeScheduleGoal, summerRule } from './testing';

describe('расписание', () => {
  it('ставит занятия по дням недели', () => {
    const goal = makeScheduleGoal({ start: '2027-03-29', end: '2027-04-04' });
    expect([...buildPlan(goal, []).keys()]).toEqual(['2027-03-29', '2027-03-31', '2027-04-02']);
  });

  it('в разные дни недели ставит разное время', () => {
    const rules = [makeRule(), makeRule({ id: 'saturday', weekdays: [6], time: '10:00' })];
    const plan = buildPlan(makeScheduleGoal({ rules, start: '2027-03-29', end: '2027-04-04' }), []);
    expect([...plan.values()]).toEqual([
      { date: '2027-03-29', time: '19:00' },
      { date: '2027-03-31', time: '19:00' },
      { date: '2027-04-02', time: '19:00' },
      { date: '2027-04-03', time: '10:00' },
    ]);
  });

  it('старая замена на лето действует вместо основного расписания', () => {
    const plan = buildPlan(makeScheduleGoal({ rules: [makeRule(), summerRule] }), []);
    expect(plan.size).toBe(171);
    expect(plan.get('2027-05-31')).toMatchObject({ time: '19:00' });
    expect(plan.get('2027-06-01')).toMatchObject({ time: '08:00' });
    expect(plan.has('2027-06-02')).toBe(false); // среда есть только в основном
    expect(plan.has('2027-08-31')).toBe(true);
    expect(plan.get('2027-09-01')).toMatchObject({ time: '19:00' });
  });

  it('в один день может стоять несколько занятий', () => {
    const rules = [
      makeRule({ name: 'Силовая' }),
      makeRule({ id: 'cardio', name: 'Кардио', weekdays: [3], time: '18:00' }),
    ];
    const goal = makeScheduleGoal({ rules, start: '2027-03-29', end: '2027-04-04' });
    const plan = buildPlan(goal, []);
    expect(plan.size).toBe(3);
    expect(plan.get('2027-03-29')?.activities).toBeUndefined();
    expect(plan.get('2027-03-31')).toEqual({
      date: '2027-03-31',
      time: '18:00',
      name: 'Кардио + Силовая',
      activities: [
        { id: 'cardio', name: 'Кардио', time: '18:00' },
        { id: 'base', name: 'Силовая', time: '19:00' },
      ],
    });
    expect(buildPlan(goal, [makeMove('2027-03-31', '2027-04-01', '10:00')]).get('2027-04-01')).toMatchObject({
      name: 'Кардио + Силовая',
      activities: [{ time: '10:00' }, { time: '10:00' }],
    });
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

  it('убирает занятие с исходного дня и ставит на новый', () => {
    const plan = buildPlan(goal, [makeMove('2027-04-02', '2027-04-03', '11:30')]);
    expect(plan.size).toBe(buildPlan(goal, []).size);
    expect(plan.has('2027-04-02')).toBe(false);
    expect(plan.get('2027-04-03')).toEqual({
      date: '2027-04-03',
      time: '11:30',
      movedFrom: '2027-04-02',
    });
  });

  it('работает для занятия, которое перенесли дважды', () => {
    const entries = [makeMove('2027-04-02', '2027-04-03'), makeMove('2027-04-03', '2027-04-04')];
    const plan = buildPlan(goal, entries);
    expect(plan.has('2027-04-03')).toBe(false);
    expect(plan.get('2027-04-04')).toMatchObject({ movedFrom: '2027-04-03' });
  });

  it('сохраняет название занятия, даже если его перенесли дважды', () => {
    const named = makeScheduleGoal({
      rules: [makeRule({ name: 'Силовая' }), makeRule({ id: 'cardio', name: 'Кардио', weekdays: [6] })],
    });
    const plan = buildPlan(named, [
      makeMove('2027-04-02', '2027-04-04'),
      makeMove('2027-04-04', '2027-04-06'),
    ]);
    expect(plan.get('2027-04-03')?.name).toBe('Кардио');
    expect(plan.get('2027-04-06')?.name).toBe('Силовая');
  });

  it('не смотрит на отметки других целей', () => {
    const other = { ...makeMove('2027-04-02', '2027-04-03'), goalId: 'other' };
    expect(buildPlan(goal, [other, makeEntry('2027-04-05')]).has('2027-04-02')).toBe(true);
  });
});
