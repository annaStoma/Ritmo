import { shiftDate } from './dates';
import { createContentReader, getRemaining, type Activity } from './plan';
import { getEditStart, saveSchedule, ungroupSlots, type SlotGroup } from './rules';
import type { ActivityMark, DayEntry, ISODate, ScheduleGoal, TakenActivity } from './types';

const isMarked = ({ status }: DayEntry) => status === 'done' || status === 'missed';

/**
 * Находит те же занятия в новом расписании. id меняется, если изменились дни или время.
 * Двум занятиям одно и то же не достаётся: иначе их отметки слились бы в одну.
 */
function matchActivities(list: Activity[], activities: Activity[]): (Activity | undefined)[] {
  const free = new Set(list);
  const found = new Map<Activity, Activity>();
  const rules: ((a: Activity, b: Activity) => boolean)[] = [
    (a, b) => a.id === b.id,
    (a, b) => a.name === b.name && a.time === b.time,
    (a, b) => a.name === b.name,
    (a, b) => a.time === b.time && (!a.name || !b.name),
  ];
  for (const isSame of rules) {
    for (const activity of activities) {
      const match = found.has(activity) ? undefined : [...free].find((item) => isSame(item, activity));
      if (!match) continue;
      found.set(activity, match);
      free.delete(match);
    }
  }
  return activities.map((activity) => found.get(activity));
}

const hasSame = (a: Activity[], b: Activity[]) =>
  a.length === b.length && a.every(({ id, name }, index) => id === b[index]?.id && name === b[index].name);

/**
 * Запоминает, какие занятия перенесли или не учитывают, если план этих дней изменился.
 * Иначе перенос забрал бы с собой и занятие, которое добавили потом.
 */
function pinTaken(before: ScheduleGoal, after: ScheduleGoal, entries: DayEntry[]): DayEntry[] {
  const readBefore = createContentReader(before, entries);
  const readAfter = createContentReader(after, entries);
  return entries.map((entry) => {
    const { movedTo, ...rest } = entry;
    const isWholeDay = entry.status === 'moved' || entry.status === 'excused';
    if (entry.goalId !== before.id || (!entry.taken && !isWholeDay)) return entry;
    const previous = readBefore(entry.date)?.activities ?? [];
    const next = readAfter(entry.date)?.activities ?? [];
    if (hasSame(previous, next)) return entry;
    const source: TakenActivity[] =
      entry.taken ?? previous.map((activity) => ({ ...activity, ...(movedTo && { movedTo }) }));
    const matches = matchActivities(next, source);
    const taken = source.map((activity, index): TakenActivity => {
      const { id, name, time } = matches[index] ?? activity;
      return { ...activity, id, name, time };
    });
    return { ...rest, taken };
  });
}

interface Edit {
  before: ScheduleGoal;
  after: ScheduleGoal;
  /** Отметки до правки */
  entries: DayEntry[];
  /** Те же отметки после pinTaken */
  pinned: DayEntry[];
}

/** Читает занятия, которые стояли на дне до правки и стоят после неё. */
function createEditReader({ before, after, entries, pinned }: Edit) {
  const readBefore = createContentReader(before, entries);
  const readAfter = createContentReader(after, pinned);
  return (entry: DayEntry, pinnedEntry: DayEntry) => ({
    previous: getRemaining(readBefore(entry.date)?.activities ?? [], entry),
    next: getRemaining(readAfter(entry.date)?.activities ?? [], pinnedEntry),
  });
}

/** Останется ли в плане то, что в этот день уже отметили. */
function isMarkKept(edit: Edit, date: ISODate): boolean {
  const index = edit.entries.findIndex(
    (item) => item.goalId === edit.before.id && item.date === date,
  );
  const entry = edit.entries[index];
  const pinnedEntry = edit.pinned[index];
  if (!entry || !pinnedEntry || !isMarked(entry)) return true;
  const { previous, next } = createEditReader(edit)(entry, pinnedEntry);
  // Сделанное вне плана может только попасть в план
  if (previous.length === 0) return true;
  return matchActivities(next, entry.activities ?? previous).every(Boolean);
}

/**
 * Сохраняет отметки за своими занятиями, когда план отмеченного дня изменился.
 * Иначе общая оценка дня отметила бы и занятие, которое добавили потом.
 */
function pinMarks(edit: Edit): DayEntry[] {
  const read = createEditReader(edit);
  return edit.entries.map((original, index) => {
    const entry = edit.pinned[index] ?? original;
    if (entry.goalId !== edit.before.id || !isMarked(entry)) return entry;
    const { previous, next } = read(original, entry);
    if (next.length === 0) return entry;

    if (entry.activities) {
      const isSamePlan = entry.activities.every(({ id }) => next.some((item) => item.id === id));
      if (isSamePlan) return entry;
      const matches = matchActivities(next, entry.activities);
      const activities = entry.activities.map((mark, order): ActivityMark => ({
        ...mark,
        ...matches[order],
      }));
      return { ...entry, activities };
    }

    // Одна отметка на несколько занятий: сделанное вне плана относим к первому из них
    const marked =
      previous.length === 0
        ? next.slice(0, 1)
        : matchActivities(next, previous).flatMap((activity) => activity ?? []);
    if (marked.length === 0 || marked.length === next.length) return entry;
    const { quality = 'good', ...rest } = entry;
    const mark = entry.status === 'missed' ? 'missed' : quality;
    return { ...rest, activities: marked.map((activity): ActivityMark => ({ ...activity, mark })) };
  });
}

export interface ScheduleChange {
  goal: ScheduleGoal;
  entries: DayEntry[];
  /** Сегодня отмечено занятие, которого в новом расписании нет, поэтому правка начнётся завтра */
  isFromTomorrow: boolean;
}

/**
 * Новое расписание цели. Действует с сегодняшнего дня: он ещё не прошёл, даже если уже отмечен.
 * Прошедшие дни меняются, только если для срока выбрали прошедшую дату.
 */
export function changeSchedule(
  goal: ScheduleGoal,
  groups: SlotGroup[],
  entries: DayEntry[],
  today: ISODate,
  createId: () => string,
): ScheduleChange {
  const build = (changeDate: ISODate): ScheduleGoal => {
    const range = { start: getEditStart(goal, changeDate), end: goal.end };
    return { ...goal, rules: saveSchedule(goal, ungroupSlots(groups, range), changeDate, createId) };
  };
  const getEdit = (after: ScheduleGoal): Edit => ({
    before: goal,
    after,
    entries,
    pinned: pinTaken(goal, after, entries),
  });
  const fromToday = getEdit(build(today));
  const isFromTomorrow = !isMarkKept(fromToday, today);
  const edit = isFromTomorrow ? getEdit(build(shiftDate(today, 1))) : fromToday;
  return { goal: edit.after, entries: pinMarks(edit), isFromTomorrow };
}
