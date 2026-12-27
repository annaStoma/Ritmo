import { describe, expect, it } from 'vitest';
import { getGoalDays } from '../../domain/days';
import { makeEntry, makeMove, makeSavingsGoal, makeScheduleGoal } from '../../domain/testing';
import type { DayEntry, Goal } from '../../domain/types';
import { createDayForm, getStatusOptions, parseDayForm, type DayForm } from './dayForm';

const today = '2027-03-31';
const goal = makeScheduleGoal();
const savings = makeSavingsGoal();

function getDay(date: string, entries: DayEntry[] = [], item: Goal = goal) {
  const day = getGoalDays(item, entries, today).find((other) => other.date === date);
  if (!day) throw new Error(date);
  return day;
}

function submit(date: string, patch: Partial<DayForm>, entries: DayEntry[] = [], item: Goal = goal) {
  const form = { ...createDayForm(item, getDay(date, entries, item), today), ...patch };
  return parseDayForm(form, { goal: item, date, entries, id: 'id' });
}

describe('начальные значения', () => {
  it('предлагает «Выполнено» с минутами по плану, но без оценки', () => {
    expect(createDayForm(goal, getDay(today), today)).toMatchObject({
      status: 'done',
      quality: null,
      minutes: '60',
      moveTime: '19:00',
    });
  });

  it('для будущего дня предлагает перенос', () => {
    expect(createDayForm(goal, getDay('2027-04-02'), today).status).toBe('moved');
  });

  it('открывает прежнюю отметку', () => {
    const entry = makeEntry('2027-03-29', { quality: 'bad', minutes: 25, comment: 'Колено' });
    expect(createDayForm(goal, getDay('2027-03-29', [entry]), today)).toMatchObject({
      quality: 'bad',
      minutes: '25',
      comment: 'Колено',
    });
  });

  it('оставляет стоящую отметку в списке, даже если плана на день уже нет', () => {
    const entry = makeEntry('2027-04-01', { status: 'excused' });
    expect(getStatusOptions(getDay('2027-04-01', [entry]), today)).toEqual(['excused']);
    expect(getStatusOptions(getDay('2027-04-01'), today)).toEqual([]);
  });
});

describe('сохранение', () => {
  it('без оценки «Выполнено» не сохраняется', () => {
    expect(submit(today, { minutes: '0' }).errors).toEqual({
      quality: 'Выберите оценку',
      minutes: 'Целое число от 1 до 1440',
    });
  });

  it('берёт только поля выбранного состояния', () => {
    expect(submit(today, { quality: 'good', comment: ' Легко ' })).toEqual({
      entry: {
        id: 'id',
        goalId: 'goal',
        date: today,
        status: 'done',
        quality: 'good',
        minutes: 60,
        comment: 'Легко',
      },
    });
    expect(submit(today, { quality: 'good', status: 'missed' })).toEqual({
      entry: { id: 'id', goalId: 'goal', date: today, status: 'missed' },
    });
  });

  it('проверяет новый день переноса', () => {
    const move = (moveDate: string, moveTime = '930') =>
      submit(today, { status: 'moved', moveDate, moveTime });
    expect(move('2027-04-01')).toMatchObject({ entry: { movedTo: { date: '2027-04-01', time: '09:30' } } });
    expect(move('').errors).toEqual({ moveDate: 'Выберите дату' });
    expect(move('2027-04-02').errors?.moveDate).toContain('уже есть занятие');
    expect(move('2028-01-01').errors?.moveDate).toContain('срока цели');
    expect(move('2027-04-01', '25:00').errors).toEqual({ moveTime: 'Время в виде 19:00' });
  });

  it('даёт изменить дату уже сделанного переноса', () => {
    const entries = [makeMove(today, '2027-04-01')];
    expect(submit(today, { moveDate: '2027-04-03' }, entries)).toMatchObject({
      entry: { movedTo: { date: '2027-04-03', time: '10:00' } },
    });
  });

  it('у взноса вместо оценки сумма, а у переноса нет времени', () => {
    expect(submit(today, { amount: '450,5' }, [], savings)).toMatchObject({ entry: { amount: 450.5 } });
    expect(submit(today, { amount: '0' }, [], savings).errors).toHaveProperty('amount');
    expect(submit(today, { status: 'moved', moveDate: '2027-04-05' }, [], savings)).toMatchObject({
      entry: { movedTo: { date: '2027-04-05', time: '00:00' } },
    });
  });
});
