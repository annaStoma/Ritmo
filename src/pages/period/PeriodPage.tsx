import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '../../components/Button';
import { formatRange } from '../../components/formatDate';
import { PlusIcon } from '../../components/icons';
import { ProgressBar } from '../../components/ProgressBar';
import { useToday } from '../../components/useToday';
import { getPeriodProgress } from '../../domain/periods';
import { useAppStore } from '../../store/useAppStore';
import { GoalDialog } from '../goal/GoalDialog';
import { ScheduleDialog } from '../goal/ScheduleDialog';
import { NotFoundPage } from '../NotFoundPage';
import { describeProgress } from '../periods/periodText';
import { GoalCard } from './GoalCard';
import styles from './PeriodPage.module.scss';

export function PeriodPage() {
  const { periodId } = useParams();
  const { periods, goals, entries } = useAppStore((state) => state.data);
  const today = useToday();
  const [isCreating, setIsCreating] = useState(false);
  const [scheduleGoalId, setScheduleGoalId] = useState<string | null>(null);

  const period = periods.find((item) => item.id === periodId);
  if (!period) return <NotFoundPage title="Период не найден" />;

  const periodGoals = goals.filter((goal) => goal.periodId === period.id);
  const progress = getPeriodProgress(period, today);
  const scheduleGoal = periodGoals.find((goal) => goal.id === scheduleGoalId);

  return (
    <div className={styles.page}>
      <div>
        <Link to="/" className={styles.back}>
          Все периоды
        </Link>
        <div className={styles.header}>
          <div className={styles.heading}>
            <h1>{period.name}</h1>
            <p>{formatRange(period)}</p>
          </div>
          <div className={styles.progress}>
            <p>{describeProgress(progress)}</p>
            <ProgressBar label="Прошло времени" value={progress.passed / progress.total} />
          </div>
        </div>
      </div>

      <section className={styles.goals} aria-labelledby="goals-title">
        <div className={styles.goalsHeader}>
          <h2 id="goals-title">Цели</h2>
          <Button variant="primary" onClick={() => setIsCreating(true)}>
            <PlusIcon />
            Добавить цель
          </Button>
        </div>
        {periodGoals.length === 0 ? (
          <p className={styles.empty}>В этом периоде пока нет целей</p>
        ) : (
          <ul className={styles.list}>
            {periodGoals.map((goal) => (
              <GoalCard key={goal.id} goal={goal} entries={entries} today={today} />
            ))}
          </ul>
        )}
      </section>

      {isCreating && (
        <GoalDialog
          period={period}
          today={today}
          onClose={() => setIsCreating(false)}
          onCreated={(goal) => setScheduleGoalId(goal.id)}
        />
      )}
      {scheduleGoal?.kind === 'schedule' && (
        <ScheduleDialog goal={scheduleGoal} today={today} onClose={() => setScheduleGoalId(null)} />
      )}
    </div>
  );
}
