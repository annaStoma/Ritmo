import { plural } from '../../components/plural';
import type { TermProgress } from '../../domain/term';

/** Сколько прошло от срока задачи, а если она не идёт, то сколько он длится. */
export function describeProgress({ phase, passed, total }: TermProgress) {
  return phase === 'active'
    ? { label: 'Прошло', text: `${passed} из ${plural(total, 'дня', 'дней', 'дней')}` }
    : { label: 'Длительность', text: plural(total, 'день', 'дня', 'дней') };
}
