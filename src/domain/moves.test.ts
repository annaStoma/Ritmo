import { describe, expect, it } from 'vitest';
import { isMoveLocked, validateMove } from './moves';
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
