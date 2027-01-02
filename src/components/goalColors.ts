import type { CSSProperties } from 'react';
import type { GoalColor } from '../domain/types';

/** Задаёт --goal-strong, --goal-day и --goal-line для всего, что внутри. */
export function getGoalColors(color: GoalColor): CSSProperties {
  return Object.fromEntries(
    ['strong', 'day', 'line'].map((shade) => [`--goal-${shade}`, `var(--goal-${color}-${shade})`]),
  );
}
