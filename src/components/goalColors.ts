import type { CSSProperties } from 'react';
import type { GoalColor } from '../domain/types';

/** Задаёт --goal-strong, --goal-medium, --goal-light и --goal-line для всего, что внутри. */
export function getGoalColors(color: GoalColor): CSSProperties {
  return Object.fromEntries(
    ['strong', 'medium', 'light', 'line'].map((shade) => [`--goal-${shade}`, `var(--goal-${color}-${shade})`]),
  );
}

/** Лёгкий градиент для срока, смешанный из цветов его целей. Без целей карточка обычная. */
export function getMixedTint(colors: GoalColor[]): CSSProperties {
  const unique = [...new Set(colors)];
  if (unique.length === 0) return {};
  // Последний цвет переходит в фон карточки, поэтому 100% оставляем фону
  const stops = unique.map((color, index) => {
    const tint = `color-mix(in srgb, var(--goal-${color}-strong) var(--tint-soft), var(--color-card))`;
    return `${tint} ${Math.round((index / unique.length) * 100)}%`;
  });
  return {
    backgroundImage: `linear-gradient(120deg, ${stops.join(', ')}, var(--color-card) 100%)`,
  };
}
