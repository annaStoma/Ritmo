import { getCloseness, type PeriodProgress } from '../../domain/periods';

/** Цвет срока: от зелёного в начале к красному в последний день, у завершённого серый. */
export function getDeadlineColor(progress: PeriodProgress): string {
  if (progress.phase === 'ended') return 'var(--color-control-border)';
  const hue = Math.round(150 - 125 * getCloseness(progress));
  return `oklch(var(--status-lightness) var(--status-chroma) ${hue})`;
}
