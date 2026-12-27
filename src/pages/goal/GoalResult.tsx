import { useState } from 'react';
import { Button } from '../../components/Button';
import { formatDate } from '../../components/formatDate';
import { formatNumber } from '../../components/formatNumber';
import { ProgressBar } from '../../components/ProgressBar';
import { getLatestMeasurement, getResultShare } from '../../domain/measurements';
import type { ISODate, ScheduleGoal } from '../../domain/types';
import styles from './GoalResult.module.scss';
import { ResultDialog } from './ResultDialog';

interface GoalResultProps {
  goal: ScheduleGoal;
  result: NonNullable<ScheduleGoal['result']>;
  today: ISODate;
}

export function GoalResult({ goal, result, today }: GoalResultProps) {
  const [isOpen, setIsOpen] = useState(false);
  const latest = getLatestMeasurement(goal.measurements);
  const format = (value: number) => [formatNumber(value), result.unit].filter(Boolean).join('\u00a0');
  const text = latest ? format(latest.value) : 'нет данных';

  return (
    <section className={styles.card} aria-labelledby="result-title">
      <div className={styles.header}>
        <h2 id="result-title">{result.label}</h2>
        <Button onClick={() => setIsOpen(true)}>Внести результат</Button>
      </div>
      <div className={styles.progress}>
        <ProgressBar
          label={`${result.label}: путь от старта до цели`}
          value={latest ? getResultShare(result, latest.value) : 0}
          color="var(--goal-strong)"
        />
        <dl>
          <div>
            <dt>Старт</dt>
            <dd>{format(result.startValue)}</dd>
          </div>
          <div>
            <dt>Сейчас</dt>
            <dd>{text}</dd>
          </div>
          <div>
            <dt>Цель</dt>
            <dd>{format(result.targetValue)}</dd>
          </div>
        </dl>
      </div>
      <p>
        {latest && `Последнее измерение ${formatDate(latest.date)}. `}
        Не влияет на регулярность и прогресс.
      </p>
      {isOpen && (
        <ResultDialog goal={goal} result={result} today={today} onClose={() => setIsOpen(false)} />
      )}
    </section>
  );
}
