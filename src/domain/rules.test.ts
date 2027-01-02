import { describe, expect, it } from 'vitest';
import { getGoalDays } from './days';
import { buildPlan } from './plan';
import {
  addSlotDates,
  getCurrentRules,
  getFreeRanges,
  getSlotDatesError,
  groupSlots,
  isScheduleOver,
  removeSlotDates,
  saveSchedule,
  ungroupSlots,
  type Slot,
} from './rules';
import { makeEntry, makeRule, makeScheduleGoal, summerRule } from './testing';
import type { ScheduleRule } from './types';

const today = '2027-03-31';
const base = makeRule();
const saturday: Slot = {
  id: 'saturday',
  weekdays: [6],
  time: '10:00',
  from: '2027-01-01',
  to: '2027-12-31',
};

/** Новая строка: в окне она начинается с сегодняшнего дня */
const fromToday = (slot: Slot): Slot => ({ ...slot, from: today });

function save(rules: ScheduleRule[], slots: Slot[], changeDate = today) {
  let count = 0;
  return saveSchedule(makeScheduleGoal({ rules }), slots, changeDate, () => `new${++count}`);
}

describe('сохранение расписания', () => {
  it('первое действует с сегодняшнего дня, а не с начала срока', () => {
    expect(save([], [fromToday(base), fromToday(saturday)])).toEqual([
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
    expect(save([base], [base, fromToday(saturday)])).toEqual([base, added]);
    expect(save([base, added], [fromToday(saturday)])).toEqual([{ ...base, to: '2027-03-30' }, added]);
  });

  it('не путает занятия, у которых совпали дни и время', () => {
    const cardio: Slot = { ...base, id: 'cardio', name: 'Кардио' };
    const added = makeRule({ id: 'new1', name: 'Кардио', from: today });
    expect(save([base], [base, fromToday(cardio)])).toEqual([base, added]);

    const rules = [{ ...base, name: 'Силовая' }, makeRule({ id: 'cardio', name: 'Кардио' })];
    expect(save(rules, rules)).toEqual(rules);
    expect(save(rules, [cardio])).toEqual([{ ...rules[0], to: '2027-03-30' }, rules[1]]);
  });

  it('не меняет прошлые дни', () => {
    const entries = [makeEntry('2027-03-26', { quality: 'good' })];
    const getPast = (rules: ScheduleRule[]) =>
      getGoalDays(makeScheduleGoal({ rules }), entries, today).filter((day) => day.date < today);
    expect(getPast(save([base], [fromToday(saturday)]))).toEqual(getPast([base]));
  });

  it('может начаться с завтрашнего дня', () => {
    const rules = save([base], [{ ...base, weekdays: [2] }], '2027-04-01');
    expect(rules.map(({ from, to }) => [from, to])).toEqual([
      ['2027-01-01', today],
      ['2027-04-01', '2027-12-31'],
    ]);
    expect(buildPlan(makeScheduleGoal({ rules }), []).has(today)).toBe(true);
  });

  it('в разные месяцы ставит разные дни', () => {
    const january: Slot = { ...fromToday(saturday), to: '2027-04-30' };
    const february: Slot = { ...saturday, id: 'sunday', weekdays: [7], from: '2027-05-01' };
    const rules = save([base], [january, february]);
    expect(rules).toEqual([
      { ...base, to: '2027-03-30' },
      { ...january, type: 'base', id: 'new1', from: today },
      { ...february, type: 'base', id: 'new2' },
    ]);
    const goal = makeScheduleGoal({ rules });
    expect(getCurrentRules(goal, today).map(({ id }) => id)).toEqual(['new1', 'new2']);
    expect(getCurrentRules(goal, '2027-05-10').map(({ id }) => id)).toEqual(['new2']);
    // Повторное сохранение без правок ничего не меняет
    expect(save(rules, getCurrentRules(goal, '2027-04-10'), '2027-04-10')).toEqual(rules);
  });

  it('с прошедшей даты действует, только если её выбрали', () => {
    const everyDay = { ...base, weekdays: [1, 2, 3, 4, 5, 6, 7] };
    const rules = save([base], [everyDay]);
    const changed = { ...base, id: 'new1', weekdays: everyDay.weekdays };
    expect(rules).toEqual([{ ...base, to: '2027-03-30' }, { ...changed, from: today }]);
    // Сдвинули начало раньше сегодняшнего дня: прежнее расписание заканчивается перед ним
    expect(save(rules, [{ ...changed, from: '2027-03-01' }])).toEqual([
      { ...base, to: '2027-02-28' },
      { ...changed, from: '2027-03-01' },
    ]);
    // С начала срока: прежнего расписания не остаётся
    expect(save(rules, [{ ...changed, from: '2027-01-01' }])).toEqual([changed]);
  });

  it('прошедшая дата не трогает другие занятия', () => {
    const strength = { ...base, name: 'Силовая' };
    const cardio: Slot = { ...saturday, id: 'cardio', name: 'Кардио', from: '2027-02-01' };
    expect(save([strength], [strength, cardio])).toEqual([
      strength,
      { ...cardio, id: 'new1', type: 'base' },
    ]);
  });

  it('срок целиком в прошлом заменяет только свои даты', () => {
    const february = { ...saturday, from: '2027-02-01', to: '2027-02-28' };
    expect(save([{ ...base, to: '2027-03-30' }], [february])).toEqual([
      { ...base, to: '2027-01-31' },
      { ...base, id: 'new1', from: '2027-03-01', to: '2027-03-30' },
      { ...february, id: 'new2', type: 'base' },
    ]);
  });

  it('если изменить только конец, правило остаётся прежним', () => {
    expect(save([base], [{ ...base, to: '2027-04-30' }])).toEqual([{ ...base, to: '2027-04-30' }]);
  });

  it('начало можно сдвинуть вперёд: до него занятий нет, а прошлое остаётся', () => {
    expect(save([base], [{ ...base, from: '2027-05-01' }])).toEqual([
      { ...base, to: '2027-03-30' },
      { ...base, id: 'new1', from: '2027-05-01' },
    ]);
  });

  it('правку, которая начнётся завтра, можно начать с сегодня', () => {
    const day = '2027-04-01';
    const everyDay = { ...base, weekdays: [1, 2, 3, 4, 5, 6, 7] };
    const rules = save([base], [everyDay], '2027-04-02');
    // У прежнего расписания на сегодня занятий нет, поэтому в окне его не видно
    const shown = getCurrentRules(makeScheduleGoal({ rules }), day);
    expect(shown).toEqual([{ ...everyDay, id: 'new1', from: '2027-04-02' }]);
    expect(save(rules, shown.map((slot) => ({ ...slot, from: day })), day)).toEqual([
      { ...base, to: '2027-03-31' },
      { ...everyDay, id: 'new1', from: day },
    ]);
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

it('показывает в окне действующие и будущие правила', () => {
  const ended = makeRule({ id: 'ended', to: '2027-02-28' });
  const current = makeRule({ id: 'current', from: '2027-03-01' });
  const goal = makeScheduleGoal({ rules: [ended, current, summerRule] });
  expect(getCurrentRules(goal, today)).toEqual([current]);
  expect(getCurrentRules(goal, '2026-12-27')).toEqual([ended, current]);
});

it('после конца срока расписание не меняется, но первое создать можно', () => {
  expect(isScheduleOver(makeScheduleGoal(), '2027-12-31')).toBe(false);
  expect(isScheduleOver(makeScheduleGoal(), '2028-01-01')).toBe(true);
  expect(isScheduleOver(makeScheduleGoal({ rules: [] }), '2028-01-01')).toBe(false);
});

it('проверяет даты строки', () => {
  const range = { start: today, end: '2027-12-31' };
  const check = (patch: Partial<Slot>) => getSlotDatesError({ ...saturday, from: today, ...patch }, range);
  expect(check({})).toBeNull();
  expect(check({ from: '' })).toBe('badFrom');
  expect(check({ from: '2027-03-30' })).toBe('badFrom');
  expect(check({ to: '' })).toBe('badTo');
  expect(check({ to: '2028-01-01' })).toBe('badTo');
  expect(check({ from: '2027-05-02', to: '2027-05-01' })).toBe('endBeforeStart');
  expect(check({ to: '2027-04-02' })).toBe('noDays'); // суббота только 3 апреля
  expect(check({ to: '2027-04-03' })).toBeNull();
});

describe('сроки одного занятия', () => {
  const range = { start: '2027-01-02', end: '2027-03-31' };
  const first: Slot = { id: 'a', name: 'Кардио', weekdays: [1, 3, 5], time: '19:00', from: range.start, to: range.end };

  it('собирает строки с одним названием в одно занятие', () => {
    const slots: Slot[] = [
      { ...first, id: 'b', from: '2027-02-01' },
      { ...first, to: '2027-01-31' },
      { ...first, id: 'c', name: 'Силовая' },
    ];
    const groups = groupSlots(slots);
    expect(groups.map(({ name, slots }) => [name, slots.map(({ id }) => id)])).toEqual([
      ['Кардио', ['a', 'b']],
      ['Силовая', ['c']],
    ]);
    expect(ungroupSlots(groups, range)).toHaveLength(3);
  });

  it('без названия собирает только те, что не пересекаются по датам', () => {
    const unnamed = { ...first, name: undefined };
    const january = { ...unnamed, to: '2027-01-31' };
    expect(groupSlots([january, { ...unnamed, id: 'b', from: '2027-02-01' }])).toHaveLength(1);
    expect(groupSlots([january, { ...unnamed, id: 'b' }])).toHaveLength(2);
  });

  it('новый срок начинается со следующего месяца или сразу после последнего', () => {
    const two = addSlotDates([first], 'b', range);
    expect(two.map(({ from, to }) => [from, to])).toEqual([
      ['2027-01-02', '2027-01-31'],
      ['2027-02-01', '2027-03-31'],
    ]);
    const ended = { ...first, to: '2027-01-15' };
    expect(addSlotDates([ended], 'b', range)[1]).toMatchObject({ from: '2027-01-16', to: range.end });
    // Занятие идёт с прошлого месяца: заканчивается нынешний, а не прошедший
    const running = { ...first, from: '2026-12-01' };
    expect(addSlotDates([running], 'b', range)[0]).toMatchObject({ from: '2026-12-01', to: '2027-01-31' });
    // Месяцев впереди больше нет
    const march = { ...first, from: '2027-03-05' };
    expect(addSlotDates([march], 'b', range)[0]).toEqual(march);
  });

  it('незаполненный срок убирается без следа, а заполненный оставляет перерыв', () => {
    const two = addSlotDates([first], 'b', range);
    expect(removeSlotDates(two, 'b')).toEqual([first]);
    const filled = two.map((slot) => (slot.id === 'b' ? { ...slot, weekdays: [7] } : slot));
    expect(removeSlotDates(filled, 'b')).toEqual([{ ...first, to: '2027-01-31' }]);
  });

  describe('для всех остальных дат', () => {
    const main: Slot = { ...first, isDefault: true };
    const february: Slot = { ...first, id: 'b', weekdays: [7], from: '2027-02-01', to: '2027-02-28' };
    const group = { id: 'a', name: 'Кардио', slots: [main, february] };
    const goal = makeScheduleGoal({ start: range.start, end: range.end, rules: [] });
    let count = 0;
    const saveGroups = (slots: Slot[], rules: ScheduleRule[] = []) =>
      saveSchedule({ ...goal, rules }, ungroupSlots([{ ...group, slots }], range), range.start, () => `new${++count}`);

    it('занимает всё, кроме отдельно заданных сроков', () => {
      expect(getFreeRanges(group, range)).toEqual([
        { start: '2027-01-02', end: '2027-01-31' },
        { start: '2027-03-01', end: '2027-03-31' },
      ]);
      const plan = buildPlan({ ...goal, rules: saveGroups(group.slots) }, []);
      expect(plan.has('2027-01-04')).toBe(true); // понедельник
      expect(plan.has('2027-02-01')).toBe(false); // понедельник, но в феврале только воскресенья
      expect(plan.has('2027-02-07')).toBe(true);
      expect(plan.has('2027-03-01')).toBe(true);
    });

    it('без него незанятые даты остаются пустыми', () => {
      const plan = buildPlan({ ...goal, rules: saveGroups([february]) }, []);
      expect([...plan.keys()].every((date) => date.startsWith('2027-02'))).toBe(true);
    });

    it('после сохранения снова собирается в один срок, и повторное сохранение ничего не меняет', () => {
      const rules = saveGroups(group.slots);
      const [saved] = groupSlots(getCurrentRules({ ...goal, rules }, range.start));
      expect(saved?.slots.map(({ isDefault, weekdays }) => [Boolean(isDefault), weekdays])).toEqual([
        [true, [1, 3, 5]],
        [false, [7]],
      ]);
      const again = saveGroups(saved!.slots, rules);
      expect(new Set(again)).toEqual(new Set(rules));
    });

    it('новый срок рядом с ним занимает один месяц', () => {
      const dates = (slots: Slot[]) => {
        const added = addSlotDates(slots, 'c', range).at(-1);
        return [added?.from, added?.to];
      };
      expect(dates([main])).toEqual(['2027-02-01', '2027-02-28']);
      expect(dates([main, february])).toEqual(['2027-03-01', '2027-03-31']);
    });
  });
});
