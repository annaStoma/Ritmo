import { isInRange, shiftDate } from './dates';
import type { Goal, ISODate, ScheduleGoal, ScheduleRule } from './types';

/** Строка в окне расписания: занятие, дни недели и время. Действует до конца срока. */
export interface Slot {
  id: string;
  name?: string | undefined;
  weekdays: number[];
  time: string;
}

/** Вместо времени, если занятие на весь день */
export const ALL_DAY = 'allDay';

export const isValidTime = (time: string) =>
  time === ALL_DAY || /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

/**
 * С какого дня действует правка расписания. Если сегодняшнее занятие уже отмечено,
 * то с завтрашнего: иначе отметка могла бы оказаться вне плана.
 */
export function getChangeDate(today: ISODate, isTodayMarked: boolean): ISODate {
  return isTodayMarked ? shiftDate(today, 1) : today;
}

/** Правка действует с changeDate и прошлое не меняет. Если срок уже закончился, то на весь срок. */
function getStart(goal: ScheduleGoal, changeDate: ISODate): ISODate {
  const isPast = goal.rules.length === 0 && changeDate > goal.end;
  return isPast || goal.start > changeDate ? goal.start : changeDate;
}

/** Правила, которые можно изменить в окне расписания. */
export function getCurrentRules(goal: ScheduleGoal, changeDate: ISODate): ScheduleRule[] {
  const start = getStart(goal, changeDate);
  return goal.rules.filter(
    (rule) => rule.type === 'base' && isInRange(start, { start: rule.from, end: rule.to }),
  );
}

const getName = ({ name }: Slot) => name?.trim() || undefined;

const isSamePlan = (a: Slot, b: Slot) =>
  a.time === b.time && [...a.weekdays].sort().join() === [...b.weekdays].sort().join();

/**
 * Правила после сохранения окна. Если дни и время прежние, правило остаётся, и у него меняется
 * только название. Остальное заканчивается накануне changeDate, а новые дни и время действуют
 * с changeDate до конца срока.
 */
export function saveSchedule(
  goal: ScheduleGoal,
  slots: Slot[],
  changeDate: ISODate,
  createId: () => string,
): ScheduleRule[] {
  const from = getStart(goal, changeDate);
  const lastPastDay = shiftDate(changeDate, -1);
  const kept = getCurrentRules(goal, changeDate).filter((rule) => rule.to === goal.end);
  const findSlot = (rule: ScheduleRule) =>
    kept.includes(rule) ? slots.find((slot) => isSamePlan(slot, rule)) : undefined;

  const previous = goal.rules.flatMap((rule) => {
    const slot = findSlot(rule);
    if (slot) return [{ ...rule, name: getName(slot) }];
    if (rule.from > lastPastDay) return [];
    return [rule.to > lastPastDay ? { ...rule, to: lastPastDay } : rule];
  });
  const added = slots
    .filter((slot) => from <= goal.end && !kept.some((rule) => isSamePlan(slot, rule)))
    .map((slot): ScheduleRule => {
      const { weekdays, time } = slot;
      const name = getName(slot);
      return { id: createId(), type: 'base', name, weekdays, time, from, to: goal.end };
    });
  return [...previous, ...added];
}

/** Расписание уже не изменить: все дни цели прошли. */
export function isScheduleOver(goal: Goal, changeDate: ISODate): boolean {
  return goal.kind === 'schedule' && goal.rules.length > 0 && changeDate > goal.end;
}
