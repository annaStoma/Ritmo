import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '../../components/Button';
import { getGoalColors } from '../../components/goalColors';
import { PageTitle } from '../../components/PageTitle';
import { useToday } from '../../components/useToday';
import { getGoalDays } from '../../domain/days';
import type { ISODate } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { NotFoundPage } from '../NotFoundPage';
import { DayDialog } from '../day/DayDialog';
import { DayLegend } from './DayLegend';
import { GoalCalendar } from './GoalCalendar';
import { GoalDialog } from './GoalDialog';
import { GoalMetrics } from './GoalMetrics';
import styles from './GoalPage.module.scss';
import { GoalResult } from './GoalResult';
import { GoalTabs } from './GoalTabs';
import { ScheduleDialog } from './ScheduleDialog';
import { describeSchedule } from './scheduleText';

export function GoalPage() {
  const { periodId, goalId } = useParams();
  const { periods, goals, entries } = useAppStore((state) => state.data);
  const navigate = useNavigate();
  const today = useToday();
  const [dialog, setDialog] = useState<'goal' | 'schedule' | null>(null);
  const [markingDate, setMarkingDate] = useState<ISODate | null>(null);
  const close = () => setDialog(null);

  const period = periods.find((item) => item.id === periodId);
  const periodGoals = goals.filter((item) => item.periodId === periodId);
  const goal = periodGoals.find((item) => item.id === goalId);
  if (!period || !goal) return <NotFoundPage title="Цель не найдена" />;

  const days = getGoalDays(goal, entries, today);

  return (
    <div className={styles.page} style={getGoalColors(goal.color)}>
      <PageTitle text={goal.name} />
      <div>
        <Link to={`/periods/${period.id}`} className={styles.back}>
          {period.name}
        </Link>
        <GoalTabs goals={periodGoals} currentId={goal.id} entries={entries} today={today} />
      </div>

      <div className={styles.header}>
        <div className={styles.heading}>
          <h1>{goal.name}</h1>
          <p className={styles.title}>{goal.title}</p>
          {goal.description && <p className={styles.description}>{goal.description}</p>}
          <ul className={styles.schedule}>
            {describeSchedule(goal, today).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <div className={styles.actions}>
          <Button onClick={() => setDialog('goal')}>Изменить цель</Button>
          {goal.kind === 'schedule' && (
            <Button variant="primary" onClick={() => setDialog('schedule')}>
              Расписание
            </Button>
          )}
        </div>
      </div>

      <GoalMetrics goal={goal} days={days} today={today} />
      <div className={styles.cards}>
        {goal.kind === 'schedule' && goal.result && (
          <GoalResult goal={goal} result={goal.result} today={today} />
        )}
        <DayLegend kind={goal.kind} />
      </div>
      <GoalCalendar goal={goal} days={days} today={today} onSelect={setMarkingDate} />

      {dialog === 'goal' && (
        <GoalDialog
          period={period}
          goal={goal}
          today={today}
          onClose={close}
          onDeleted={() => void navigate(`/periods/${period.id}`, { replace: true })}
        />
      )}
      {markingDate && (
        <DayDialog
          goal={goal}
          date={markingDate}
          today={today}
          onClose={() => setMarkingDate(null)}
        />
      )}
      {dialog === 'schedule' && goal.kind === 'schedule' && (
        <ScheduleDialog goal={goal} today={today} onClose={close} />
      )}
    </div>
  );
}
