import { describe, expect, it } from 'vitest';
import { createDayForm, getStatusOptions, parseDayForm } from '../pages/day/dayForm';
import { getIndicators } from '../pages/goal/goalIndicators';
import { getScheduleLines } from '../pages/goal/scheduleText';
import { getGoalDays } from './days';
import { saveEntry } from './entries';
import { getSessions } from './sessions';
import { makeDatesGoal, makeEntry, makeMove } from './testing';
import type { DayEntry } from './types';
import { getWeek, getWeekSummary } from './week';

const goal = makeDatesGoal();
const getDay = (date: string, entries: DayEntry[], today: string) =>
  getGoalDays(goal, entries, today).find((day) => day.date === date)!;

describe('дело по датам', () => {
  it('стоит в плане только в свои дни', () => {
    const planned = getGoalDays(goal, [], '2027-01-02').filter((day) => day.planned);
    expect(planned.map(({ date, state }) => [date, state])).toEqual([
      ['2027-02-10', 'planned'],
      ['2027-08-12', 'planned'],
    ]);
  });

  it('видно сегодня, в плане недели и среди забытых', () => {
    expect(getSessions([goal], [], '2027-02-10').today).toHaveLength(1);
    expect(getSessions([goal], [], '2027-02-11').unmarked.map(({ day }) => day.date)).toEqual(['2027-02-10']);
    const week = getWeek([goal], [], '2027-08-09');
    expect(week[3]?.items.map(({ time, state }) => [time, state])).toEqual([['14:00', 'planned']]);
  });

  it('отмечается без оценки', () => {
    const day = getDay('2027-02-10', [], '2027-02-10');
    const form = { ...createDayForm(goal, day, '2027-02-10'), status: 'done' as const };
    const result = parseDayForm(form, { goal, date: day.date, entries: [], id: 'e' });
    if (result.errors) throw new Error('Отметка не сохранилась');
    const { entry } = result;
    expect(entry).toEqual({ id: 'e', goalId: 'goal', date: '2027-02-10', status: 'done' });
    const { entries } = saveEntry({ version: 2, goals: [goal], entries: [] }, entry);
    expect(getDay('2027-02-10', entries, '2027-02-10').state).toBe('completed');
    const week = getWeek([goal], entries, '2027-02-10');
    expect(week[2]?.items[0]?.state).toBe('completed');
    expect(getWeekSummary(week)).toEqual({ total: 1, done: 1, ahead: 0 });
    expect(getIndicators(goal, entries, '2027-02-10')).toEqual([
      { label: 'Сделано', text: '1 из 2', value: 0.5 },
    ]);
  });

  it('переносится заранее вместе со временем', () => {
    const day = getDay('2027-08-12', [], '2027-03-01');
    expect(getStatusOptions(day, '2027-03-01')).toEqual(['moved', 'excused']);
    const form = createDayForm(goal, day, '2027-03-01');
    expect(form.moveTime).toBe('14:00');
    const move = makeMove('2027-08-12', '2027-09-02', '15:00');
    expect(getScheduleLines(goal, '2027-03-01', [move])).toEqual([
      { mark: 'весь день', title: '10 февраля 2027' },
      { mark: '15:00', title: '2 сентября 2027' },
    ]);
    expect(getDay('2027-08-12', [move], '2027-03-01').state).toBe('moved');
    expect(getDay('2027-09-02', [move], '2027-03-01').planned?.time).toBe('15:00');
  });

  it('несделанное и ненужное считаются по-разному', () => {
    const getText = (status: DayEntry['status']) =>
      getIndicators(goal, [makeEntry('2027-02-10', { status })], '2027-03-01')[0]?.text;
    expect(getText('missed')).toBe('0 из 2');
    expect(getText('excused')).toBe('0 из 1');
  });
});
