import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { BackLink } from '../../components/BackLink';
import { Button } from '../../components/Button';
import { DialogPresence } from '../../components/DialogPresence';
import { getGoalColors } from '../../components/goalColors';
import { PageTitle } from '../../components/PageTitle';
import { guardEdit } from '../../components/useSyncWarning';
import { useToday } from '../../components/useToday';
import { getGoalDays } from '../../domain/days';
import type { ISODate } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { NotFoundPage } from '../NotFoundPage';
import { DayDialog } from '../day/DayDialog';
import { GoalBackdrop } from './GoalBackdrop';
import { GoalCalendar } from './GoalCalendar';
import { GoalDialog } from './GoalDialog';
import { GoalMetrics } from './GoalMetrics';
import { LegendButton } from './LegendButton';
import styles from './GoalPage.module.scss';
import { PriorityBadge } from './PriorityBadge';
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
  const goal = goals.find((item) => item.id === goalId && item.periodId === periodId);
  if (!period || !goal) return <NotFoundPage title="Цель не найдена" />;

  const days = getGoalDays(goal, entries, today);

  return (
    <div className={styles.page} style={getGoalColors(goal.color)}>
      <PageTitle text={goal.name} />
      <GoalBackdrop color={goal.color} />
      <div>
        <BackLink to={`/periods/${period.id}`}>Все цели</BackLink>
        <div className={styles.header}>
          <div className={styles.heading}>
            <div className={styles.title}>
              <h1 title={goal.name}>{goal.name}</h1>
              <PriorityBadge priority={goal.priority} />
            </div>
            {goal.description && <p className={styles.description}>{goal.description}</p>}
            <ul className={styles.schedule}>
              {describeSchedule(goal, today).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div className={styles.actions}>
            <Button onClick={guardEdit(() => setDialog('goal'))}>Изменить цель</Button>
            {goal.kind === 'schedule' && (
              <Button variant="primary" onClick={guardEdit(() => setDialog('schedule'))}>
                Расписание
              </Button>
            )}
            <div className={styles.legend}>
              <LegendButton goal={goal} />
            </div>
          </div>
        </div>
      </div>

      <GoalMetrics goal={goal} days={days} />
      <GoalCalendar goal={goal} days={days} today={today} onSelect={guardEdit(setMarkingDate)} />

      <DialogPresence>
        {dialog === 'goal' && (
          <GoalDialog
            period={period}
            goal={goal}
            today={today}
            onClose={close}
            onDeleted={() => void navigate(`/periods/${period.id}`, { replace: true })}
          />
        )}
      </DialogPresence>
      <DialogPresence>
        {markingDate && (
          <DayDialog
            goal={goal}
            date={markingDate}
            today={today}
            onClose={() => setMarkingDate(null)}
          />
        )}
      </DialogPresence>
      <DialogPresence>
        {dialog === 'schedule' && goal.kind === 'schedule' && (
          <ScheduleDialog goal={goal} today={today} onClose={close} />
        )}
      </DialogPresence>
    </div>
  );
}
