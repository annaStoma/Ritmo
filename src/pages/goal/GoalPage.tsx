import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { BackLink } from '../../components/BackLink';
import { Button } from '../../components/Button';
import { DialogPresence } from '../../components/DialogPresence';
import { formatRange } from '../../components/formatDate';
import { getGoalColors } from '../../components/goalColors';
import { PageTitle } from '../../components/PageTitle';
import { guardEdit } from '../../components/useSyncWarning';
import { useToday } from '../../components/useToday';
import { getGoalDays } from '../../domain/days';
import type { Goal, ISODate } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { NotFoundPage } from '../NotFoundPage';
import { DayDialog } from '../day/DayDialog';
import { GoalCalendar } from './GoalCalendar';
import { GoalDialog } from './GoalDialog';
import { GoalMetrics } from './GoalMetrics';
import { LegendButton } from './LegendButton';
import styles from './GoalPage.module.scss';
import { PriorityBadge } from './PriorityBadge';
import { ScheduleDialog } from './ScheduleDialog';
import { getScheduleLines } from './scheduleText';

const SCHEDULE_TITLES: Record<Goal['kind'], string> = {
  schedule: 'Расписание',
  dates: 'Даты',
  savings: 'Взносы',
};

export function GoalPage() {
  const { goalId } = useParams();
  const { goals, entries } = useAppStore((state) => state.data);
  const navigate = useNavigate();
  // День, к которому перешли из планов на неделю
  const { state } = useLocation() as { state: { date?: ISODate } | null };
  const today = useToday();
  const [dialog, setDialog] = useState<'goal' | 'schedule' | null>(null);
  const [markingDate, setMarkingDate] = useState<ISODate | null>(null);
  const close = () => setDialog(null);

  const goal = goals.find((item) => item.id === goalId);
  if (!goal) return <NotFoundPage title="Задача не найдена" />;

  const days = getGoalDays(goal, entries, today);
  const lines = getScheduleLines(goal, today, entries);

  return (
    <div className={styles.page} style={getGoalColors(goal.color)}>
      <PageTitle text={goal.name} />
      <div>
        <BackLink to="/">Все задачи</BackLink>
        <div className={styles.header}>
          <div className={styles.heading}>
            <div className={styles.title}>
              <h1 title={goal.name}>{goal.name}</h1>
              <PriorityBadge priority={goal.priority} />
            </div>
            {goal.kind !== 'dates' && <p>{formatRange(goal)}</p>}
          </div>
          {goal.description && <p className={styles.description}>{goal.description}</p>}
          <div className={styles.actions}>
            <Button onClick={guardEdit(() => setDialog('goal'))}>Изменить задачу</Button>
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

      {lines.length > 0 && (
        <section className={styles.schedule} aria-labelledby="schedule-title">
          <h2 id="schedule-title">{SCHEDULE_TITLES[goal.kind]}</h2>
          <ul>
            {lines.map(({ mark, title, text }, index) => (
              <li key={index}>
                {mark && <span className={styles.time}>{mark}</span>}
                <div>
                  {title && <strong>{title}</strong>}
                  {text && <span>{text}</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <GoalMetrics goal={goal} days={days} today={today} />
      <GoalCalendar
        goal={goal}
        days={days}
        today={today}
        shownDate={state?.date}
        onSelect={guardEdit(setMarkingDate)}
      />

      <DialogPresence>
        {dialog === 'goal' && (
          <GoalDialog
            goal={goal}
            today={today}
            onClose={close}
            onDeleted={() => void navigate('/', { replace: true })}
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
