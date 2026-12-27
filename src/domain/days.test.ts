import { describe, expect, it } from 'vitest';
import { getAllowedStatuses, getGoalDays } from './days';
import { makeEntry, makeMove, makeSavingsGoal, makeScheduleGoal } from './testing';
import type { DayEntry, ISODate } from './types';

const today = '2027-03-31';

function getDay(date: ISODate, entries: DayEntry[] = [], now = today) {
  const day = getGoalDays(makeScheduleGoal(), entries, now).find((item) => item.date === date);
  if (!day) throw new Error(`Нет дня ${date}`);
  return day;
}

describe('состояние дня', () => {
  it('без отметки зависит от плана и сегодняшней даты', () => {
    expect(getDay('2027-03-30').state).toBe('none');
    expect(getDay('2027-03-29').state).toBe('unmarked');
    expect(getDay('2027-04-02').state).toBe('planned');
  });

  it('сегодня становится «не отмечено» только на следующий день', () => {
    expect(getDay(today)).toMatchObject({ state: 'planned', isToday: true });
    expect(getDay(today, [], '2027-04-01')).toMatchObject({ state: 'unmarked', isToday: false });
  });

  it('показывает отметку', () => {
    const date = '2027-03-29';
    expect(getDay(date, [makeEntry(date, { quality: 'bad' })]).state).toBe('bad');
    expect(getDay(date, [makeEntry(date, { quality: 'medium' })]).state).toBe('medium');
    expect(getDay(date, [makeEntry(date, { quality: 'good' })]).state).toBe('good');
    expect(getDay(date, [makeEntry(date, { status: 'missed' })]).state).toBe('missed');
    expect(getDay(date, [makeEntry(date, { status: 'excused' })]).state).toBe('excused');
  });

  it('при переносе меняет оба дня', () => {
    const entries = [makeMove('2027-04-02', '2027-04-03')];
    expect(getDay('2027-04-02', entries)).toMatchObject({ state: 'moved', planned: null });
    expect(getDay('2027-04-03', entries).state).toBe('planned');
  });

  it('перенесённое и не отмеченное занятие тоже становится «не отмечено»', () => {
    expect(getDay('2027-03-30', [makeMove('2027-03-29', '2027-03-30')]).state).toBe('unmarked');
  });

  it('у взноса нет оценки', () => {
    const days = getGoalDays(makeSavingsGoal(), [makeEntry('2027-01-31', { amount: 500 })], today);
    expect(days.find((day) => day.date === '2027-01-31')?.state).toBe('contributed');
  });
});

describe('доступные отметки', () => {
  it('в будущем только перенос и «не учитывать»', () => {
    expect(getAllowedStatuses(getDay('2027-04-02'), today)).toEqual(['moved', 'excused']);
    expect(getAllowedStatuses(getDay('2027-04-03'), today)).toEqual([]);
  });

  it('сегодня и в прошлом все, а без плана только «выполнено»', () => {
    expect(getAllowedStatuses(getDay(today), today)).toHaveLength(4);
    expect(getAllowedStatuses(getDay('2027-03-30'), today)).toEqual(['done']);
  });

  it('перенесённый день можно изменить', () => {
    const day = getDay('2027-04-02', [makeMove('2027-04-02', '2027-04-03')]);
    expect(getAllowedStatuses(day, today)).toEqual(['moved', 'excused']);
  });
});
