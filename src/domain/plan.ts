import { getLastDayOfMonth, getWeekday, isInRange, listDates } from './dates';
import type { DayEntry, Goal, ISODate, SavingsGoal, ScheduleGoal, ScheduleRule } from './types';

export interface PlannedItem {
  date: ISODate;
  /** null у взносов: у них есть только день */
  time: string | null;
  /** 0 у взносов */
  minutes: number;
  /** День, с которого занятие перенесли */
  movedFrom?: ISODate;
}

/** Всё запланированное на срок цели. На день приходится не больше одного занятия. */
export type Plan = ReadonlyMap<ISODate, PlannedItem>;

/** Правило, действующее на дату: override важнее base. День недели не учитывается. */
export function findActiveRule(rules: ScheduleRule[], date: ISODate): ScheduleRule | undefined {
  const active = rules.filter((rule) => rule.from <= date && date <= rule.to);
  return active.find((rule) => rule.type === 'override') ?? active[0];
}

function getScheduledItem(goal: ScheduleGoal, date: ISODate): PlannedItem | null {
  const rule = findActiveRule(goal.rules, date);
  if (!rule?.weekdays.includes(getWeekday(date))) return null;
  return { date, time: rule.time, minutes: rule.durationMin };
}

function getContribution(goal: SavingsGoal, date: ISODate): PlannedItem | null {
  const day = Math.min(goal.dayOfMonth, getLastDayOfMonth(date));
  return Number(date.slice(8)) === day ? { date, time: null, minutes: 0 } : null;
}

export function buildPlan(goal: Goal, entries: DayEntry[]): Plan {
  const plan = new Map<ISODate, PlannedItem>();
  for (const date of listDates(goal)) {
    const item = goal.kind === 'schedule' ? getScheduledItem(goal, date) : getContribution(goal, date);
    if (item) plan.set(date, item);
  }

  const moves = entries.filter((entry) => entry.goalId === goal.id && entry.status === 'moved');
  const moveByTarget = new Map(moves.map((entry) => [entry.movedTo?.date, entry]));

  /** Занятие могли переносить несколько раз, поэтому длительность ищем у самого первого дня. */
  const getOriginalMinutes = (date: ISODate, seen = new Set<ISODate>()): number => {
    const previous = moveByTarget.get(date);
    if (previous && !seen.has(date)) return getOriginalMinutes(previous.date, seen.add(date));
    if (goal.kind === 'savings') return 0;
    // Дни недели могли поменять уже после переноса: тогда берём длительность правила на эту дату
    return plan.get(date)?.minutes ?? findActiveRule(goal.rules, date)?.durationMin ?? 0;
  };

  const movedItems = moves.flatMap((entry): PlannedItem[] => {
    if (!entry.movedTo || !isInRange(entry.movedTo.date, goal)) return [];
    return [
      {
        date: entry.movedTo.date,
        time: goal.kind === 'savings' ? null : entry.movedTo.time,
        minutes: getOriginalMinutes(entry.date),
        movedFrom: entry.date,
      },
    ];
  });

  for (const item of movedItems) plan.set(item.date, item);
  for (const entry of moves) plan.delete(entry.date);
  return plan;
}
