import type { ScheduleGoal } from './types';

type Measurement = ScheduleGoal['measurements'][number];

/** Добавляет значение. На один день приходится одно: новое заменяет прежнее. Порядок по датам. */
export function setMeasurement(list: Measurement[], added: Measurement): Measurement[] {
  return [...list.filter(({ date }) => date !== added.date), added].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function getLatestMeasurement(list: Measurement[]): Measurement | null {
  return list.reduce<Measurement | null>(
    (latest, item) => (latest && latest.date > item.date ? latest : item),
    null,
  );
}

/** Доля пути от старта до цели, от 0 до 1. Работает и когда цель меньше старта. */
export function getResultShare(
  { startValue, targetValue }: NonNullable<ScheduleGoal['result']>,
  value: number,
): number {
  if (startValue === targetValue) return value === targetValue ? 1 : 0;
  return Math.min(1, Math.max(0, (value - startValue) / (targetValue - startValue)));
}
