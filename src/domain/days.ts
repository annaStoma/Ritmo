import { listDates } from './dates';
import { getOverallMark } from './marks';
import { buildPlan, type PlannedItem } from './plan';
import type { DayEntry, EntryStatus, Goal, ISODate, Mark, Quality } from './types';

export type DayState =
  | 'none'
  | 'planned'
  | 'unmarked'
  | Quality
  | 'contributed'
  /** Дело по дате сделано: оценок у таких дел нет */
  | 'completed'
  | 'missed'
  | 'moved'
  | 'excused';

/** Занятие дня со своей отметкой */
export interface DayActivity {
  /** Есть, только если занятий в этот день несколько */
  id?: string;
  name?: string | undefined;
  /** null у взносов и занятий вне плана */
  time: string | null;
  /** null, пока не отметили */
  mark: Mark | null;
}

export interface Day {
  date: ISODate;
  state: DayState;
  isToday: boolean;
  /** У перенесённого дня плана нет: занятие считается на новом дне */
  planned: PlannedItem | null;
  entry: DayEntry | null;
  /** Занятия по плану или сделанное сверх него. Пусто, если дня нет ни там, ни там */
  activities: DayActivity[];
}

function getActivities({ planned, entry }: Pick<Day, 'planned' | 'entry'>): DayActivity[] {
  if (!planned && entry?.status !== 'done') return [];
  const items: Omit<DayActivity, 'mark'>[] = planned?.activities ?? [
    { name: planned?.name, time: planned?.time ?? null },
  ];
  const marks = entry?.activities;
  if (marks) {
    const markById = new Map(marks.map(({ id, mark }) => [id, mark]));
    const isSamePlan = marks.every(({ id }) => items.some((item) => item.id === id));
    // План перенесённого дня мог измениться уже после отметки, тогда верим отметке
    if (!isSamePlan) return marks;
    return items.map((item) => ({ ...item, mark: markById.get(item.id ?? '') ?? null }));
  }
  const mark =
    entry?.status === 'done'
      ? (entry.quality ?? 'good')
      : entry?.status === 'missed'
        ? 'missed'
        : null;
  return items.map((item) => ({ ...item, mark }));
}

/** Отметили только часть занятий дня. */
export function isPartlyMarked({ activities }: Day): boolean {
  return activities.some(({ mark }) => mark) && activities.some(({ mark }) => !mark);
}

function getState(goal: Goal, day: Omit<Day, 'state'>, today: ISODate): DayState {
  const { entry, planned, date, activities } = day;
  if (entry) {
    if (entry.status === 'done' && goal.kind === 'savings') return 'contributed';
    if (entry.status === 'done' && goal.kind === 'dates') return 'completed';
    // Если перенесли или не учитывают не всё, день остаётся в плане с остальными занятиями
    if (entry.status !== 'done' && !entry.activities && !planned?.taken) return entry.status;
    const marks = activities.flatMap(({ mark }) => mark ?? []);
    if (marks.length > 0 && marks.length === activities.length) return getOverallMark(marks);
  }
  if (!planned) return 'none';
  return date < today ? 'unmarked' : 'planned';
}

/** Все дни от начала до конца цели. */
export function getGoalDays(goal: Goal, entries: DayEntry[], today: ISODate): Day[] {
  const plan = buildPlan(goal, entries);
  const entryByDate = new Map(
    entries.filter((entry) => entry.goalId === goal.id).map((entry) => [entry.date, entry]),
  );

  return listDates(goal).map((date) => {
    const planned = plan.get(date) ?? null;
    const entry = entryByDate.get(date) ?? null;
    const activities = getActivities({ planned, entry });
    const day = { date, isToday: date === today, planned, entry, activities };
    return { ...day, state: getState(goal, day, today) };
  });
}

/**
 * День входит в подсчёты: он в плане или сделан сверх плана.
 * «Не учитывать» и перенесённые на другой день не входят.
 */
export function isCounted({ planned, state, entry }: Day): boolean {
  return state !== 'excused' && (planned !== null || entry?.status === 'done');
}

/** Какие отметки можно поставить в этот день. */
export function getAllowedStatuses(day: Day, today: ISODate): EntryStatus[] {
  // Перенесённый день остаётся доступным для изменения, хотя плана на нём уже нет
  const hasPlan = day.planned !== null || day.entry?.status === 'moved';
  if (day.date > today) return hasPlan ? ['moved', 'excused'] : [];
  return hasPlan ? ['done', 'missed', 'moved', 'excused'] : ['done'];
}
