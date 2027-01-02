import { getLastDayOfMonth, getWeekday, isInRange, listDates, shiftDate, type DateRange } from './dates';
import type { Goal, ISODate, ScheduleGoal, ScheduleRule } from './types';

/** Строка в окне расписания: занятие, дни недели, время и даты, в которые оно действует. */
export interface Slot {
  id: string;
  name?: string | undefined;
  weekdays: number[];
  time: string;
  from: ISODate;
  to: ISODate;
  /** Действует во все даты, не занятые другими сроками занятия. Свои даты тогда не важны */
  isDefault?: boolean | undefined;
}

/** Вместо времени, если занятие на весь день */
export const ALL_DAY = 'allDay';

export const isValidTime = (time: string) =>
  time === ALL_DAY || /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

/**
 * С какого дня действует правка, если не выбрать дату раньше: прошлое остаётся как было. Если расписания не было,
 * а срок уже закончился, то весь срок.
 */
export function getEditStart(goal: ScheduleGoal, changeDate: ISODate): ISODate {
  const isPast = goal.rules.length === 0 && changeDate > goal.end;
  return isPast || goal.start > changeDate ? goal.start : changeDate;
}

const max = (a: ISODate, b: ISODate) => (a > b ? a : b);

/** Есть ли между датами хотя бы один из дней недели. */
function hasDays({ weekdays, from, to }: Pick<Slot, 'weekdays' | 'from' | 'to'>): boolean {
  const lastOfWeek = shiftDate(from, 6);
  return listDates({ start: from, end: to < lastOfWeek ? to : lastOfWeek }).some((date) =>
    weekdays.includes(getWeekday(date)),
  );
}

/** Правила, которые можно изменить в окне расписания: действующие и будущие. */
export function getCurrentRules(goal: ScheduleGoal, changeDate: ISODate): ScheduleRule[] {
  const start = getEditStart(goal, changeDate);
  return goal.rules.filter(
    (rule) =>
      rule.type === 'base' && rule.to >= start && hasDays({ ...rule, from: max(rule.from, start) }),
  );
}

export type SlotDatesError = 'badFrom' | 'badTo' | 'endBeforeStart' | 'noDays';

/** Что не так с датами строки. Они могут быть любыми в пределах срока цели. */
export function getSlotDatesError(slot: Slot, { start, end }: DateRange): SlotDatesError | null {
  const { from, to, weekdays } = slot;
  if (!from || !isInRange(from, { start, end })) return 'badFrom';
  if (!to || to > end) return 'badTo';
  if (to < from) return 'endBeforeStart';
  return weekdays.length > 0 && !hasDays(slot) ? 'noDays' : null;
}

const hasSameDays = (a: Slot, b: Slot) =>
  a.time === b.time && [...a.weekdays].sort().join() === [...b.weekdays].sort().join();

const getName = ({ name }: Slot) => name?.trim() || undefined;

/** Занятие в окне расписания: одно название и сроки со своими днями и временем. */
export interface SlotGroup {
  /** id первой строки */
  id: string;
  name: string;
  slots: Slot[];
}

const isOverlapping = (a: Slot, b: Slot) => a.from <= b.to && b.from <= a.to;

/**
 * Собирает строки с одним названием в одно занятие. Без названия вместе только те, что идут
 * друг за другом: в одни и те же даты это могут быть разные занятия. Промежутки срока
 * «для всех остальных дат» снова становятся одним сроком.
 */
export function groupSlots(slots: Slot[]): SlotGroup[] {
  const groups: SlotGroup[] = [];
  for (const slot of [...slots].sort((a, b) => a.from.localeCompare(b.from))) {
    const name = slot.name?.trim() ?? '';
    const group = groups.find(
      (item) =>
        item.name === name && (name || !item.slots.some((other) => isOverlapping(other, slot))),
    );
    if (group) group.slots.push(slot);
    else groups.push({ id: slot.id, name, slots: [slot] });
  }
  return groups.map((group) => {
    const main = group.slots.find((slot) => slot.isDefault);
    if (!main) return group;
    return {
      ...group,
      slots: group.slots.flatMap((slot) => {
        if (slot === main || !slot.isDefault) return [slot];
        return hasSameDays(slot, main) ? [] : [{ ...slot, isDefault: false }];
      }),
    };
  });
}

/** Даты, не занятые сроками занятия, кроме срока «для всех остальных дат». */
export function getFreeRanges({ slots }: SlotGroup, { start, end }: DateRange): DateRange[] {
  const busy = slots
    .filter(({ from, to, isDefault }) => !isDefault && from && from <= to)
    .sort((a, b) => a.from.localeCompare(b.from));
  const free: DateRange[] = [];
  let next = start;
  for (const { from, to } of busy) {
    if (from > next) free.push({ start: next, end: shiftDate(from, -1) });
    next = max(next, shiftDate(to, 1));
  }
  if (next <= end) free.push({ start: next, end });
  return free;
}

/** Строки для сохранения: срок «для всех остальных дат» занимает все свободные промежутки. */
export function ungroupSlots(groups: SlotGroup[], range: DateRange): Slot[] {
  return groups.flatMap((group) =>
    group.slots.flatMap((slot) => {
      const named = { ...slot, name: group.name };
      if (!slot.isDefault) return [named];
      return getFreeRanges(group, range)
        .map(({ start, end }) => ({ ...named, from: start, to: end }))
        .filter(hasDays);
    }),
  );
}

const getMonthEnd = (date: ISODate) => `${date.slice(0, 8)}${getLastDayOfMonth(date)}`;

/**
 * Добавляет занятию ещё один срок сразу после последнего. Если последний идёт до конца цели,
 * он заканчивается вместе со своим первым месяцем, а новый начинается со следующего.
 * Когда есть срок «для всех остальных дат», новый занимает один ближайший свободный месяц.
 */
export function addSlotDates(slots: Slot[], id: string, { start, end }: DateRange): Slot[] {
  const main = slots.find((slot) => slot.isDefault);
  if (main) {
    const lastBusy = slots.reduce((to, slot) => (slot.isDefault ? to : max(to, slot.to)), '');
    const from = shiftDate(lastBusy || getMonthEnd(start), 1);
    const first = from > end ? start : from;
    const monthEnd = getMonthEnd(first);
    const to = monthEnd < end ? monthEnd : end;
    return [...slots, { id, weekdays: [], time: main.time, from: first, to }];
  }
  const last = slots.reduce((a, b) => (b.to > a.to ? b : a));
  const add = (from: ISODate): Slot => ({ id, weekdays: [], time: last.time, from, to: end });
  if (last.to >= start && last.to < end) return [...slots, add(shiftDate(last.to, 1))];
  if (!last.from) return [...slots, add(start)];
  const monthEnd = getMonthEnd(max(last.from, start));
  if (monthEnd >= end) return [...slots, add(start)];
  return [
    ...slots.map((slot) => (slot === last ? { ...slot, to: monthEnd } : slot)),
    add(shiftDate(monthEnd, 1)),
  ];
}

/** Убирает срок. Если его так и не заполнили, прежний срок снова идёт до его конца. */
export function removeSlotDates(slots: Slot[], id: string): Slot[] {
  const removed = slots.find((slot) => slot.id === id);
  const rest = slots.filter((slot) => slot !== removed);
  const hasDefault = slots.some((slot) => slot.isDefault);
  if (!removed?.from || removed.weekdays.length > 0 || hasDefault) return rest;
  const lastDay = shiftDate(removed.from, -1);
  return rest.map((slot) => (slot.to === lastDay ? { ...slot, to: removed.to } : slot));
}

/**
 * Строка меняет прошлое, только если для неё выбрали прошедшую дату. Прежнее начало в прошлом
 * не считается: тогда новые дни и время действуют с start.
 */
export function isPastEdit(goal: ScheduleGoal, slot: Slot, start: ISODate): boolean {
  if (!slot.from || slot.from >= start) return false;
  const origin = goal.rules.find((rule) => rule.id === slot.id);
  return origin?.from !== slot.from || slot.to < start;
}

/** Убирает из правила даты другого срока. */
function cutRule(rule: ScheduleRule, { from, to }: Slot, createId: () => string): ScheduleRule[] {
  if (rule.to < from || to < rule.from) return [rule];
  const before = rule.from < from ? [{ ...rule, to: shiftDate(from, -1) }] : [];
  const after =
    rule.to > to
      ? [{ ...rule, id: before.length > 0 ? createId() : rule.id, from: shiftDate(to, 1) }]
      : [];
  return [...before, ...after];
}

/**
 * Правила после сохранения окна. Если дни, время и начало прежние, правило остаётся, и у него
 * меняются только название и конец. Остальное заканчивается накануне changeDate, а новые дни
 * и время действуют в свои даты, но не раньше changeDate. Исключение: строки, для которых выбрали
 * прошедшую дату. Они действуют с неё и заменяют прежнее расписание этого занятия.
 */
export function saveSchedule(
  goal: ScheduleGoal,
  slots: Slot[],
  changeDate: ISODate,
  createId: () => string,
): ScheduleRule[] {
  const start = getEditStart(goal, changeDate);
  const lastPastDay = shiftDate(changeDate, -1);
  const isSamePlan = (a: Slot, b: Slot) =>
    hasSameDays(a, b) && max(a.from, start) === max(b.from, start);

  const pastEdits = slots.filter((slot) => isPastEdit(goal, slot, start));
  const replacedIds = new Set(pastEdits.map(({ id }) => id));

  // У двух занятий могут совпасть и дни, и время, поэтому каждому правилу своя строка:
  // сначала та же самая, а потом любая с такими же днями, временем и названием. С другим
  // названием это другое занятие, и прошедшие дни стали бы называться по-новому
  const current = getCurrentRules(goal, changeDate).filter(({ id }) => !replacedIds.has(id));
  const free = new Set(slots.filter((slot) => !pastEdits.includes(slot)));
  const slotByRule = new Map<ScheduleRule, Slot>();
  for (const isSameId of [true, false]) {
    for (const rule of current) {
      if (slotByRule.has(rule)) continue;
      const slot = [...free].find(
        (item) => isSamePlan(item, rule) && (isSameId ? item.id === rule.id : getName(item) === getName(rule)),
      );
      if (!slot) continue;
      slotByRule.set(rule, slot);
      free.delete(slot);
    }
  }

  const kept: ScheduleRule[] = [];
  let past: ScheduleRule[] = [];
  for (const rule of goal.rules) {
    const slot = slotByRule.get(rule);
    if (slot) kept.push({ ...rule, name: getName(slot), to: slot.to, isDefault: slot.isDefault });
    else if (rule.from <= lastPastDay && !replacedIds.has(rule.id)) {
      past.push(rule.to > lastPastDay ? { ...rule, to: lastPastDay } : rule);
    }
  }

  // Прежнее расписание без названия относим к изменённому занятию, если другого такого в окне нет
  const hasUnnamed = slots.some((slot) => !getName(slot));
  for (const slot of pastEdits) {
    const origin = goal.rules.find(({ id }) => id === slot.id);
    const names = new Set([getName(slot), ...(origin ? [origin.name] : [])]);
    if (origin && !hasUnnamed) names.add(undefined);
    past = past.flatMap((rule) => (names.has(rule.name) ? cutRule(rule, slot, createId) : [rule]));
  }

  const toRule = (slot: Slot, id: string, from: ISODate): ScheduleRule => {
    const { weekdays, time, to, isDefault } = slot;
    return { id, type: 'base', name: getName(slot), weekdays, time, from, to, isDefault };
  };
  const edited = pastEdits.map((slot) => {
    const hasOrigin = goal.rules.some(({ id }) => id === slot.id);
    return toRule(slot, hasOrigin ? slot.id : createId(), slot.from);
  });
  const added = slots
    .filter((slot) => start <= goal.end && free.has(slot))
    .map((slot) => toRule(slot, createId(), max(slot.from, start)));
  // Порядок прежних правил сохраняется
  const order = new Map(goal.rules.map(({ id }, index) => [id, index]));
  const getOrder = ({ id }: ScheduleRule) => order.get(id) ?? goal.rules.length;
  return [...[...past, ...kept].sort((a, b) => getOrder(a) - getOrder(b)), ...edited, ...added];
}

/** Расписание уже не изменить: все дни цели прошли. */
export function isScheduleOver(goal: Goal, changeDate: ISODate): boolean {
  return goal.kind === 'schedule' && goal.rules.length > 0 && changeDate > goal.end;
}
