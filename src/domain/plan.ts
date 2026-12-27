import { getContributionDay } from './contributions';
import { getWeekday, isInRange, listDates } from './dates';
import { ALL_DAY } from './rules';
import type { DayEntry, Goal, ISODate, SavingsGoal, ScheduleGoal, ScheduleRule } from './types';

/** Одно из занятий дня */
export interface Activity {
  /** id правила расписания */
  id: string;
  name?: string | undefined;
  time: string;
}

export interface PlannedItem {
  date: ISODate;
  /** null у взносов: у них есть только день. Если занятий несколько, время первого */
  time: string | null;
  /** Название занятия из расписания, у нескольких общее: «Кардио + Силовая» */
  name?: string | undefined;
  /** Только если занятий в этот день несколько. Отметка у каждого своя */
  activities?: Activity[];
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

function getScheduledItem(goal: ScheduleGoal, date: ISODate): PlannedItem | null {
  const weekday = getWeekday(date);
  const activities = getActiveRules(goal.rules, date)
    .filter((rule) => rule.weekdays.includes(weekday))
    .map(({ id, name, time }): Activity => ({ id, name, time }))
    .sort((a, b) => getTimeOrder(a.time).localeCompare(getTimeOrder(b.time)));
  const [first] = activities;
  if (!first) return null;
  if (activities.length === 1) return { date, name: first.name, time: first.time };
  const names = new Set(activities.flatMap(({ name }) => name ?? []));
  return { date, time: first.time, name: [...names].join(' + ') || undefined, activities };
}

function getContribution(goal: SavingsGoal, date: ISODate): PlannedItem | null {
  return Number(date.slice(8)) === getContributionDay(goal, date) ? { date, time: null } : null;
}

export function buildPlan(goal: Goal, entries: DayEntry[]): Plan {
  const plan = new Map<ISODate, PlannedItem>();
  for (const date of listDates(goal)) {
    const item = goal.kind === 'schedule' ? getScheduledItem(goal, date) : getContribution(goal, date);
    if (item) plan.set(date, item);
  }

  const moves = entries.filter((entry) => entry.goalId === goal.id && entry.status === 'moved');
  const moveByTarget = new Map(moves.map((entry) => [entry.movedTo?.date, entry]));

  /** Занятие могли переносить несколько раз, поэтому название ищем у самого первого дня. */
  const getOriginal = (date: ISODate, seen = new Set<ISODate>()): PlannedItem | undefined => {
    const previous = moveByTarget.get(date);
    if (previous && !seen.has(date)) return getOriginal(previous.date, seen.add(date));
    return plan.get(date);
  };

  const movedItems = moves.flatMap((entry): PlannedItem[] => {
    if (!entry.movedTo || !isInRange(entry.movedTo.date, goal)) return [];
    const { time } = entry.movedTo;
    const original = getOriginal(entry.date);
    return [
      {
        date: entry.movedTo.date,
        time: goal.kind === 'savings' ? null : time,
        name: original?.name,
        // Переносится весь день целиком, на одно время
        ...(original?.activities && {
          activities: original.activities.map((activity) => ({ ...activity, time })),
        }),
        movedFrom: entry.date,
      },
    ];
  });

  for (const item of movedItems) plan.set(item.date, item);
  for (const entry of moves) plan.delete(entry.date);
  return plan;
}
