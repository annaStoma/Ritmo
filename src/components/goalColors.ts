import type { CSSProperties } from 'react';
import type { GoalColor } from '../domain/types';

/** Задаёт --goal-strong, --goal-medium и --goal-light для всего, что внутри. */
export function getGoalColors(color: GoalColor): CSSProperties {
  return Object.fromEntries(
    ['strong', 'medium', 'light'].map((shade) => [`--goal-${shade}`, `var(--goal-${color}-${shade})`]),
  );
}
