import type { CSSProperties } from 'react';
import type { CustomColor, GoalColor } from '../domain/types';

export const isCustomColor = (color: string): color is CustomColor => color.startsWith('#');

/** Слишком тёмный или светлый свой цвет сдвигается к середине, чтобы его было видно в обеих темах. */
const getCustomShades = (color: CustomColor) => ({
  day: `oklch(from ${color} clamp(0.5, l, 0.85) c h)`,
  // Контур контрастнее: в светлой теме темнее, в тёмной светлее
  line: `color-mix(in srgb, ${color} 70%, var(--color-text))`,
});

const getShades = (color: GoalColor) =>
  isCustomColor(color)
    ? getCustomShades(color)
    : { day: `var(--goal-${color}-day)`, line: `var(--goal-${color}-line)` };

/** Задаёт --goal-day и --goal-line для всего, что внутри. */
export function getGoalColors(color: GoalColor): CSSProperties {
  const { day, line } = getShades(color);
  return { '--goal-day': day, '--goal-line': line } as CSSProperties;
}
