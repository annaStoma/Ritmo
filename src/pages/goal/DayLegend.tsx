import type { DayState } from '../../domain/days';
import type { Goal } from '../../domain/types';
import { DayCell } from './DayCell';
import { STATE_NAMES } from './dayText';
import styles from './DayLegend.module.scss';

const NOTES: Partial<Record<DayState, string>> = {
  unmarked: '?',
  contributed: '500',
  completed: '✓',
};

const PLAN_STATES: DayState[] = ['none', 'planned', 'unmarked'];

const MARKS: Record<Goal['kind'], { title: string; states: DayState[] }> = {
  schedule: { title: 'Как прошло', states: ['missed', 'bad', 'medium', 'fine', 'good'] },
  dates: { title: 'Как прошло', states: ['missed', 'completed'] },
  savings: { title: 'Взносы', states: ['missed', 'contributed'] },
};

const renderState = (state: DayState) => (
  <li key={state}>
    <DayCell state={state} number={5} note={NOTES[state]} />
    {STATE_NAMES[state]}
  </li>
);

export function DayLegend({ kind }: { kind: Goal['kind'] }) {
  const marks = MARKS[kind];
  return (
    <div className={styles.legend}>
      <div>
        <h2>Дни</h2>
        <ul>
          {PLAN_STATES.map(renderState)}
          <li>
            <DayCell state="none" isToday number={5} />
            Сегодня
          </li>
          {kind === 'schedule' && (
            <>
              <li>
                <DayCell state="planned" marks={[null, null]} number={5} />
                Несколько занятий
              </li>
              <li>
                <DayCell state="medium" marks={['good', 'missed']} number={5} />
                Точка: сделано, чёрточка: не было
              </li>
            </>
          )}
        </ul>
      </div>
      <div>
        <h2>{marks.title}</h2>
        <ul>{marks.states.map(renderState)}</ul>
        {kind === 'savings' && <p>Рядом с монетой сумма взноса</p>}
      </div>
    </div>
  );
}
