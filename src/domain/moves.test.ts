import { describe, expect, it } from 'vitest';
import { getGoalDays } from './days';
import { getScheduleMetrics } from './metrics';
import { getMissedInWeek, isMoveLocked, saveReplacement, validateMove } from './moves';
import { makeEntry, makeMove, makeScheduleGoal } from './testing';

const goal = makeScheduleGoal();

describe('проверка переноса', () => {
  it('разрешает свободный день в пределах цели', () => {
    expect(validateMove(goal, [], '2027-04-02', '2027-04-03')).toBeNull();
  });

  it('не даёт перенести на занятый день', () => {
    const extra = makeEntry('2027-04-03');
    const move = makeMove('2027-04-05', '2027-04-03');
    expect(validateMove(goal, [], '2027-04-02', '2027-04-05')).toBe('busy');
    expect(validateMove(goal, [], '2027-04-02', '2027-04-02')).toBe('busy');
    expect(validateMove(goal, [extra], '2027-04-02', '2027-04-03')).toBe('busy');
    expect(validateMove(goal, [move], '2027-04-02', '2027-04-03')).toBe('busy');
  });

  it('не даёт перенести на день, план которого уже меняли', () => {
    const move = makeMove('2027-04-05', '2027-04-03');
    const excused = makeEntry('2027-04-07', { status: 'excused' });
    expect(validateMove(goal, [move], '2027-04-02', '2027-04-05')).toBe('planChanged');
    expect(validateMove(goal, [excused], '2027-04-02', '2027-04-07')).toBe('planChanged');
  });

  it('не выходит за срок цели и не переносит пустой день', () => {
    expect(validateMove(goal, [], '2027-12-31', '2028-01-01')).toBe('outsideGoal');
    expect(validateMove(goal, [], '2027-04-03', '2027-04-04')).toBe('nothingToMove');
  });

  it('даёт изменить дату переноса и перенести ещё раз', () => {
    const move = makeMove('2027-04-02', '2027-04-03');
    expect(validateMove(goal, [move], '2027-04-02', '2027-04-04')).toBeNull();
    expect(validateMove(goal, [move], '2027-04-03', '2027-04-04')).toBeNull();
  });
});

describe('блокировка переноса', () => {
  it('действует, пока на новом дне есть отметка', () => {
    const move = makeMove('2027-04-02', '2027-04-03');
    const mark = makeEntry('2027-04-03');
    expect(isMoveLocked(move, [move])).toBe(false);
    expect(isMoveLocked(move, [move, { ...mark, goalId: 'other' }])).toBe(false);
    expect(isMoveLocked(move, [move, mark])).toBe(true);
    expect(isMoveLocked(mark, [move, mark])).toBe(false);
  });
});

describe('занятие вместо пропущенного', () => {
  // Пн 22, ср 24 и пт 26 марта. В четверг 25-го по плану ничего нет
  const today = '2027-03-31';
  const thursday = makeEntry('2027-03-25', { quality: 'good' });
  const monday = makeEntry('2027-03-22', { quality: 'good' });
  const wednesday = makeEntry('2027-03-24', { status: 'missed', comment: 'Болела' });

  it('предлагает только пропуски и неотмеченные дни той же недели', () => {
    const entries = [monday, wednesday];
    expect(getMissedInWeek(goal, entries, '2027-03-25', today)).toEqual(['2027-03-24', '2027-03-26']);
    expect(getMissedInWeek(goal, entries, '2027-03-25', '2027-03-25')).toEqual(['2027-03-24']);
    const excused = makeEntry('2027-03-26', { status: 'excused' });
    expect(getMissedInWeek(goal, [...entries, excused], '2027-03-25', today)).toEqual(['2027-03-24']);
  });

  it('переносит план с пропуска, и он больше не считается', () => {
    const data = { version: 1 as const, periods: [], goals: [goal], entries: [monday, wednesday] };
    const saved = saveReplacement(data, goal, '2027-03-24', thursday, () => 'new');
    const days = getGoalDays(goal, saved.entries, today);
    const getState = (date: string) => days.find((day) => day.date === date)?.state;
    expect([getState('2027-03-24'), getState('2027-03-25')]).toEqual(['moved', 'good']);
    expect(saved.entries.find(({ date }) => date === '2027-03-24')).toMatchObject({
      id: wednesday.id,
      comment: 'Болела',
      movedTo: { date: '2027-03-25', time: '19:00' },
    });
    const before = getScheduleMetrics(getGoalDays(goal, data.entries, today));
    const after = getScheduleMetrics(days);
    expect(after).toMatchObject({ done: before.done + 1, totalPlanned: before.totalPlanned });
  });
});
