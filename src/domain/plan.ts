import { getContributionDay } from './contributions';
import { getWeekday, isInRange, listDates } from './dates';
import { getMoves, type Move } from './entries';
import { ALL_DAY } from './rules';
import type {
  DatesGoal,
  DayEntry,
  Goal,
  ISODate,
  PlannedActivity,
  SavingsGoal,
  ScheduleGoal,
  ScheduleRule,
  TakenActivity,
} from './types';

export type Activity = PlannedActivity;

export interface PlannedItem {
  date: ISODate;
  /** null у взносов: у них есть только день. Если занятий несколько, время первого */
  time: string | null;
  /** Название занятия из расписания, у нескольких общее: «Кардио + Силовая» */
  name?: string | undefined;
  /** Если занятий в этот день несколько или часть из них перенесли. Отметка у каждого своя */
  activities?: Activity[];
  /** Занятия, которые с этого дня перенесли или решили не учитывать. В activities остальные */
  taken?: TakenActivity[];
  /** День, с которого занятие перенесли */
  movedFrom?: ISODate;
}

/** Всё запланированное на срок цели. */
export type Plan = ReadonlyMap<ISODate, PlannedItem>;

/** Правила, действующие на дату. Если есть override, остальные в этот день не действуют. */
function getActiveRules(rules: ScheduleRule[], date: ISODate): ScheduleRule[] {
  const active = rules.filter((rule) => rule.from <= date && date <= rule.to);
  const overrides = active.filter((rule) => rule.type === 'override');
  return overrides.length > 0 ? overrides : active;
}

/** Правило на дату. Если в этот день недели занятия нет, любое из действующих. */
export function findRule(rules: ScheduleRule[], date: ISODate): ScheduleRule | undefined {
  const active = getActiveRules(rules, date);
  return active.find((rule) => rule.weekdays.includes(getWeekday(date))) ?? active[0];
}

/** Занятие на весь день стоит раньше остальных */
const getTimeOrder = (time: string) => (time === ALL_DAY ? '' : time);

const sortByTime = (activities: Activity[]) =>
  [...activities].sort((a, b) => getTimeOrder(a.time).localeCompare(getTimeOrder(b.time)));

function getScheduled(goal: ScheduleGoal | DatesGoal, date: ISODate): Activity[] {
  if (goal.kind === 'dates') {
    return goal.dates.filter((item) => item.date === date).map(({ time }) => ({ id: date, time }));
  }
  const weekday = getWeekday(date);
  return sortByTime(
    getActiveRules(goal.rules, date)
      .filter((rule) => rule.weekdays.includes(weekday))
      .map(({ id, name, time }) => ({ id, name, time })),
  );
}

/** Сколько накоплено по отметкам. */
function getSaved(goal: SavingsGoal, entries: DayEntry[]): number {
  return entries
    .filter((entry) => entry.goalId === goal.id && entry.status === 'done')
    .reduce((total, entry) => total + (entry.amount ?? goal.monthlyAmount), 0);
}

const hasContribution = (goal: SavingsGoal, date: ISODate) =>
  date >= (goal.plannedFrom ?? goal.start) &&
  Number(date.slice(8)) === getContributionDay(goal, date);

/** Что стоит на дне, если не смотреть на отметку самого этого дня */
export interface DayContent {
  /** Занятия по расписанию и перенесённые сюда. У взносов пусто */
  activities: Activity[];
  movedFrom?: ISODate;
  /** Время переноса */
  time?: string;
}

/** Возвращает функцию, которая находит содержимое дня. null, если на нём ничего нет. */
export function createContentReader(
  goal: Goal,
  entries: DayEntry[],
): (date: ISODate) => DayContent | null {
  const movesByTarget = new Map<ISODate, (Move & { from: ISODate })[]>();
  for (const entry of entries) {
    if (entry.goalId !== goal.id) continue;
    for (const move of getMoves(entry)) {
      const others = movesByTarget.get(move.date) ?? [];
      movesByTarget.set(move.date, [...others, { ...move, from: entry.date }]);
    }
  }

  // Занятие могли переносить несколько раз, поэтому идём до самого первого дня
  const read = (date: ISODate, seen: Set<ISODate>): DayContent | null => {
    const scheduled = goal.kind === 'savings' ? [] : getScheduled(goal, date);
    const isPlanned = goal.kind === 'savings' ? hasContribution(goal, date) : scheduled.length > 0;
    const [move, ...rest] = movesByTarget.get(date) ?? [];
    if (!move || seen.has(date) || !isInRange(date, goal)) {
      return isPlanned ? { activities: scheduled } : null;
    }
    seen.add(date);
    const moved = [move, ...rest].flatMap(({ from, time, activity }) => {
      const source = activity ? [activity] : (read(from, seen)?.activities ?? []);
      return source.map(({ id, name }) => ({ id, name, time }));
    });
    const ids = new Set(moved.map(({ id }) => id));
    // Сюда могли перенести то же занятие, которое потом добавили и на этот день
    const own = scheduled.map((item) => (ids.has(item.id) ? { ...item, id: `${item.id} ${date}` } : item));
    return { activities: sortByTime([...moved, ...own]), movedFrom: move.from, time: move.time };
  };
  return (date) => read(date, new Set());
}

/** Занятия, которые остаются на дне после переноса или «Не учитывать». */
export function getRemaining(activities: Activity[], entry: DayEntry | undefined): Activity[] {
  if (!entry?.taken) return entry?.status === 'moved' ? [] : activities;
  const ids = new Set(entry.taken.map(({ id }) => id));
  return activities.filter(({ id }) => !ids.has(id));
}

function toItem(
  goal: Goal,
  date: ISODate,
  { activities, movedFrom, time }: DayContent,
  taken?: TakenActivity[],
): PlannedItem {
  const names = new Set(activities.flatMap(({ name }) => name ?? []));
  return {
    date,
    time: goal.kind === 'savings' ? null : (activities[0]?.time ?? time ?? null),
    name: [...names].join(' + ') || undefined,
    ...((activities.length > 1 || taken) && { activities }),
    ...(taken && { taken }),
    ...(movedFrom && { movedFrom }),
  };
}

export function buildPlan(goal: Goal, entries: DayEntry[]): Plan {
  const read = createContentReader(goal, entries);
  const entryByDate = new Map(
    entries.filter((entry) => entry.goalId === goal.id).map((entry) => [entry.date, entry]),
  );
  // Вся сумма собрана: остальные взносы уже не нужны
  const isComplete = goal.kind === 'savings' && getSaved(goal, entries) >= goal.targetAmount;

  const plan = new Map<ISODate, PlannedItem>();
  for (const date of listDates(goal)) {
    const content = read(date);
    const entry = entryByDate.get(date);
    if (!content || (isComplete && !entry)) continue;
    const activities = getRemaining(content.activities, entry);
    if (entry?.taken) {
      // Всё перенесли или не учитывают: на дне остаётся только то, что не учитывают
      const excused = entry.taken.filter(({ movedTo }) => !movedTo);
      if (activities.length > 0) {
        plan.set(date, toItem(goal, date, { ...content, activities }, entry.taken));
      } else if (excused.length > 0) {
        plan.set(date, toItem(goal, date, { ...content, activities: excused }));
      }
    } else if (!entry?.movedTo) {
      plan.set(date, toItem(goal, date, content));
    }
  }
  return plan;
}
