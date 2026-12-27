import { formatDate, formatRange } from '../../components/formatDate';
import { plural } from '../../components/plural';
import { shiftDate, type DateRange } from '../../domain/dates';
import type { PeriodProgress } from '../../domain/periods';

export const formatDays = (count: number) => plural(count, 'день', 'дня', 'дней');

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Название по датам: «2027 год», «Первое полугодие 2027», «Январь – март 2027». */
export function suggestPeriodName(range: DateRange): string {
  const { start, end } = range;
  const year = start.slice(0, 4);
  const sameYear = year === end.slice(0, 4);
  const days = `${start.slice(5)} ${end.slice(5)}`;
  if (sameYear && days === '01-01 12-31') return `${year} год`;
  if (sameYear && days === '01-01 06-30') return `Первое полугодие ${year}`;
  if (sameYear && days === '07-01 12-31') return `Второе полугодие ${year}`;

  const isWholeMonths = start.endsWith('-01') && shiftDate(end, 1).endsWith('-01');
  if (!isWholeMonths) return formatRange(range);
  const last = formatDate(end, 'LLLL yyyy');
  if (start.slice(0, 7) === end.slice(0, 7)) return capitalize(last);
  return capitalize(`${formatDate(start, sameYear ? 'LLLL' : 'LLLL yyyy')} – ${last}`);
}

export function describeProgress({ phase, passed, total }: PeriodProgress): string {
  if (phase === 'future') return `Ещё не начался, ${formatDays(total)}`;
  if (phase === 'ended') return `Завершён, ${formatDays(total)}`;
  return `Прошло ${passed} из ${plural(total, 'дня', 'дней', 'дней')}`;
}
