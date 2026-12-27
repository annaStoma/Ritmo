/** Цвет полосы выполнения: красный в начале, зелёный у финиша. value от 0 до 1. */
export function getProgressColor(value: number): string {
  const hue = Math.round(25 + 125 * Math.min(1, Math.max(0, value)));
  return `oklch(var(--status-lightness) var(--status-chroma) ${hue})`;
}
