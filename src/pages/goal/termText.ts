import { plural } from '../../components/plural';
import type { TermProgress } from '../../domain/term';

const formatDays = (count: number) => plural(count, 'день', 'дня', 'дней');

/** Сколько прошло от срока задачи. */
export function describeProgress({ phase, passed, total }: TermProgress): string {
  if (phase === 'future') return `Ещё не началась, ${formatDays(total)}`;
  if (phase === 'ended') return `Завершена, ${formatDays(total)}`;
  return `Прошло ${passed} из ${plural(total, 'дня', 'дней', 'дней')}`;
}
