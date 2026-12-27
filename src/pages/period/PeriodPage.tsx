import { useRef, useState } from 'react';
import { useParams } from 'react-router';
import { BackLink } from '../../components/BackLink';
import { Button } from '../../components/Button';
import { DialogPresence } from '../../components/DialogPresence';
import { focusIfLost } from '../../components/focusIfLost';
import { formatRange } from '../../components/formatDate';
import { EditIcon, PlusIcon } from '../../components/icons';
import { PageTitle } from '../../components/PageTitle';
import { ProgressBar } from '../../components/ProgressBar';
import { guardEdit } from '../../components/useSyncWarning';
import { useToday } from '../../components/useToday';
import { isInRange } from '../../domain/dates';
import { getPeriodProgress } from '../../domain/periods';
import { getSessions, type Session } from '../../domain/sessions';
import { useAppStore } from '../../store/useAppStore';
import { DayDialog } from '../day/DayDialog';
import { DeleteGoalDialog } from '../goal/DeleteGoalDialog';
import { GoalDialog } from '../goal/GoalDialog';
import { ScheduleDialog } from '../goal/ScheduleDialog';
import { NotFoundPage } from '../NotFoundPage';
import { getDeadlineColor } from '../periods/deadlineColor';
import { PeriodDialog } from '../periods/PeriodDialog';
import { describeProgress } from '../periods/periodText';
import { GoalCard } from './GoalCard';
import styles from './PeriodPage.module.scss';
import { TodayBlock } from './TodayBlock';
import { UnmarkedBlock } from './UnmarkedBlock';

export function PeriodPage() {
  const { periodId } = useParams();
  const { periods, goals, entries } = useAppStore((state) => state.data);
  const today = useToday();
  const [isEditing, setIsEditing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [scheduleGoalId, setScheduleGoalId] = useState<string | null>(null);

  const [marking, setMarking] = useState<Session | null>(null);
  const blocksRef = useRef<HTMLDivElement>(null);

  const period = periods.find((item) => item.id === periodId);
  if (!period) return <NotFoundPage title="Срок не найден" />;

  const periodGoals = goals.filter((goal) => goal.periodId === period.id);
  const progress = getPeriodProgress(period, today);
  const sessions = getSessions(periodGoals, entries, today);
  const isCurrent = isInRange(today, period);
  const markingGoal = periodGoals.find((goal) => goal.id === marking?.goal.id);

  // Отмеченная строка исчезает, а кнопки над списком выключаются
  const keepFocus = () => focusIfLost(() => blocksRef.current);
  const deletingGoal = periodGoals.find((goal) => goal.id === deletingId);
  const scheduleGoal = periodGoals.find((goal) => goal.id === scheduleGoalId);

  return (
    <div className={styles.page}>
      <PageTitle text={period.name} />
      <div>
        <BackLink to="/">Все сроки</BackLink>
        <div className={styles.header}>
          <div className={styles.heading}>
            <div className={styles.title}>
              <h1 title={period.name}>{period.name}</h1>
              <Button
                variant="quiet"
                aria-label={`Изменить срок «${period.name}»`}
                onClick={guardEdit(() => setIsEditing(true))}
              >
                <EditIcon />
              </Button>
            </div>
            <p>{formatRange(period)}</p>
          </div>
          <div className={styles.progress}>
            <p>{describeProgress(progress)}</p>
            <ProgressBar
              label="Прошло времени"
              value={progress.passed / progress.total}
              color={getDeadlineColor(progress)}
            />
          </div>
        </div>
      </div>

      {(isCurrent || sessions.unmarked.length > 0) && (
        <div
          ref={blocksRef}
          className={styles.blocks}
          role="group"
          aria-label="Отметки"
          tabIndex={-1}
        >
          {isCurrent && (
            <TodayBlock sessions={sessions.today} today={today} onMark={guardEdit(setMarking)} />
          )}
          {sessions.unmarked.length > 0 && (
            <UnmarkedBlock
              sessions={sessions.unmarked}
              onMark={guardEdit(setMarking)}
              onMarked={keepFocus}
            />
          )}
        </div>
      )}

      <section className={styles.goals} aria-labelledby="goals-title">
        <div className={styles.goalsHeader}>
          <h2 id="goals-title">Цели</h2>
          <Button variant="primary" onClick={guardEdit(() => setIsCreating(true))}>
            <PlusIcon />
            Добавить цель
          </Button>
        </div>
        {periodGoals.length === 0 ? (
          <p className={styles.empty}>На этот срок целей пока нет</p>
        ) : (
          <ul className={styles.list}>
            {periodGoals.map((goal) => (
              <GoalCard
                key={goal.id}
                goal={goal}
                entries={entries}
                today={today}
                onDelete={guardEdit(() => setDeletingId(goal.id))}
              />
            ))}
          </ul>
        )}
      </section>

      <DialogPresence>
        {isEditing && (
          <PeriodDialog period={period} today={today} onClose={() => setIsEditing(false)} />
        )}
      </DialogPresence>
      <DialogPresence>
        {marking && markingGoal && (
          <DayDialog
            isGoalShown
            goal={markingGoal}
            date={marking.day.date}
            today={today}
            onClose={() => {
              setMarking(null);
              keepFocus();
            }}
          />
        )}
      </DialogPresence>
      <DialogPresence>
        {deletingGoal && (
          <DeleteGoalDialog goal={deletingGoal} onClose={() => setDeletingId(null)} />
        )}
      </DialogPresence>
      <DialogPresence>
        {isCreating && (
          <GoalDialog
            period={period}
            today={today}
            onClose={() => setIsCreating(false)}
            onCreated={(goal) => setScheduleGoalId(goal.id)}
          />
        )}
      </DialogPresence>
      <DialogPresence>
        {scheduleGoal?.kind === 'schedule' && (
          <ScheduleDialog goal={scheduleGoal} today={today} onClose={() => setScheduleGoalId(null)} />
        )}
      </DialogPresence>
    </div>
  );
}
