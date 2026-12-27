import { getLastDayOfMonth, getWeekday, isInRange, listDates } from './dates';
import type { DayEntry, Goal, ISODate, SavingsGoal, ScheduleGoal, ScheduleRule } from './types';

export interface PlannedItem {
  date: ISODate;
  /** null у взносов: у них есть только день */
  time: string | null;
  /** Название занятия из расписания */
  name?: string | undefined;
  /** День, с которого занятие перенесли */
  movedFrom?: ISODate;
}

/** Всё запланированное на срок цели. На день приходится не больше одного занятия. */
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

function getScheduledItem(goal: ScheduleGoal, date: ISODate): PlannedItem | null {
  const weekday = getWeekday(date);
  const rule = getActiveRules(goal.rules, date).find((item) => item.weekdays.includes(weekday));
  return rule ? { date, time: rule.time, name: rule.name } : null;
}

function getContribution(goal: SavingsGoal, date: ISODate): PlannedItem | null {
  const day = Math.min(goal.dayOfMonth, getLastDayOfMonth(date));
  return Number(date.slice(8)) === day ? { date, time: null } : null;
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
  const getOriginalName = (date: ISODate, seen = new Set<ISODate>()): string | undefined => {
    const previous = moveByTarget.get(date);
    if (previous && !seen.has(date)) return getOriginalName(previous.date, seen.add(date));
    return plan.get(date)?.name;
  };

  const movedItems = moves.flatMap((entry): PlannedItem[] => {
    if (!entry.movedTo || !isInRange(entry.movedTo.date, goal)) return [];
    return [
      {
        date: entry.movedTo.date,
        time: goal.kind === 'savings' ? null : entry.movedTo.time,
        name: getOriginalName(entry.date),
        movedFrom: entry.date,
      },
    ];
  });

  for (const item of movedItems) plan.set(item.date, item);
  for (const entry of moves) plan.delete(entry.date);
  return plan;
}
