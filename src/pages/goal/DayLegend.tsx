import type { DayState } from '../../domain/days';
import type { Goal } from '../../domain/types';
import { DayCell } from './DayCell';
import { STATE_NAMES } from './dayText';
import styles from './DayLegend.module.scss';

const NOTES: Partial<Record<DayState, string>> = {
  good: '60',
  medium: '45',
  bad: '30',
  contributed: '500',
  moved: '→',
  excused: '–',
};

const MARKS = {
  schedule: ['good', 'medium', 'bad'],
  savings: ['contributed'],
} satisfies Record<Goal['kind'], DayState[]>;

export function DayLegend({ kind }: { kind: Goal['kind'] }) {
  const states: DayState[] = ['none', 'planned', 'unmarked', ...MARKS[kind], 'missed', 'moved', 'excused'];
  return (
    <section className={styles.card} aria-labelledby="legend-title">
      <h2 id="legend-title">Обозначения</h2>
      <ul>
        {states.map((state) => (
          <li key={state}>
            <DayCell state={state} number={5} note={NOTES[state]} />
            {STATE_NAMES[state]}
          </li>
        ))}
        <li>
          <DayCell state="planned" isToday number={5} />
          Сегодня
        </li>
      </ul>
      <p>{kind === 'savings' ? 'Внизу клетки сумма взноса' : 'Внизу клетки минуты занятия'}</p>
    </section>
  );
}
