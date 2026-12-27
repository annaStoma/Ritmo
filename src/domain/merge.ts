import type { AppData, DayEntry, Goal } from './types';

/** Сравнивает содержимое. Порядок полей в объекте не важен. */
export function isEqual(a: unknown, b: unknown): boolean {
  return a === b || toStable(a) === toStable(b);
}

function toStable(value: unknown): string {
  return JSON.stringify(value, (_, item: unknown) =>
    typeof item === 'object' && item !== null && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([x], [y]) => (x < y ? -1 : 1)))
      : item,
  );
}

type MergeItem<T> = (base: T | undefined, local: T, remote: T) => T;

/**
 * Объединяет два списка, зная, каким он был при прошлой синхронизации.
 * Что изменили или удалили только в одном месте, берём оттуда. Если в обоих, побеждает local.
 */
function mergeList<T>(
  base: T[],
  local: T[],
  remote: T[],
  getKey: (item: T) => string,
  mergeItem: MergeItem<T> = (_, item) => item,
): T[] {
  const [baseMap, localMap, remoteMap] = [base, local, remote].map(
    (list) => new Map(list.map((item) => [getKey(item), item])),
  ) as [Map<string, T>, Map<string, T>, Map<string, T>];

  return [...new Set([...localMap.keys(), ...remoteMap.keys()])].flatMap((key) => {
    const [before, mine, theirs] = [baseMap.get(key), localMap.get(key), remoteMap.get(key)];
    if (isEqual(mine, before)) return theirs === undefined ? [] : [theirs];
    if (isEqual(theirs, before) || theirs === undefined) return mine === undefined ? [] : [mine];
    return mine === undefined ? [] : [mergeItem(before, mine, theirs)];
  });
}

/** Измерения одной цели могли внести на разных устройствах: их объединяем по дням. */
const mergeGoal: MergeItem<Goal> = (base, local, remote) => {
  if (local.kind !== 'schedule' || remote.kind !== 'schedule') return local;
  const before = base?.kind === 'schedule' ? base : undefined;
  const withoutMeasurements = (goal?: Goal) => goal && { ...goal, measurements: [] };
  const isLocalChanged = !isEqual(withoutMeasurements(local), withoutMeasurements(before));
  return {
    ...(isLocalChanged ? local : remote),
    measurements: mergeList(
      before?.measurements ?? [],
      local.measurements,
      remote.measurements,
      (item) => item.date,
    ).sort((a, b) => a.date.localeCompare(b.date)),
  };
};

const getId = (item: { id: string }) => item.id;
// Один и тот же день могли отметить на двух устройствах, и id у отметок будут разные
const getEntryKey = ({ goalId, date }: DayEntry) => `${goalId} ${date}`;

const EMPTY: AppData = { version: 1, periods: [], goals: [], entries: [] };

/** base: данные при прошлой синхронизации, null, если её ещё не было. */
export function mergeData(base: AppData | null, local: AppData, remote: AppData): AppData {
  const before = base ?? EMPTY;
  const periods = mergeList(before.periods, local.periods, remote.periods, getId);
  const periodIds = new Set(periods.map(getId));
  // Период могли удалить на одном устройстве, а на другом добавить в него цель
  const goals = mergeList(before.goals, local.goals, remote.goals, getId, mergeGoal).filter((goal) =>
    periodIds.has(goal.periodId),
  );
  const goalIds = new Set(goals.map(getId));
  const entries = mergeList(before.entries, local.entries, remote.entries, getEntryKey).filter(
    (entry) => goalIds.has(entry.goalId),
  );
  return { version: 1, periods, goals, entries };
}
