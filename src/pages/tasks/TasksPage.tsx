import { useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { DialogPresence } from '../../components/DialogPresence';
import { focusIfLost } from '../../components/focusIfLost';
import { PlusIcon } from '../../components/icons';
import { PageTitle } from '../../components/PageTitle';
import { guardEdit } from '../../components/useSyncWarning';
import { useCurrentTime, useToday } from '../../components/useToday';
import { getSessions, type Session } from '../../domain/sessions';
import { groupGoals } from '../../domain/term';
import type { Goal } from '../../domain/types';
import { getTodayItems } from '../../domain/week';
import { useAppStore } from '../../store/useAppStore';
import { DayDialog } from '../day/DayDialog';
import { DeleteGoalDialog } from '../goal/DeleteGoalDialog';
import { GoalDialog } from '../goal/GoalDialog';
import { ScheduleDialog } from '../goal/ScheduleDialog';
import { GoalCard } from './GoalCard';
import styles from './TasksPage.module.scss';
import { TodayBlock } from './TodayBlock';
import { UnmarkedBlock } from './UnmarkedBlock';

/** Все задачи: что сделать сегодня, что забыли отметить и карточки. */
export function TasksPage() {
  const { goals, entries } = useAppStore((state) => state.data);
  const today = useToday();
  const now = useCurrentTime();
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [scheduleGoalId, setScheduleGoalId] = useState<string | null>(null);
  const [marking, setMarking] = useState<Pick<Session, 'goal' | 'day'> | null>(null);
  const [isEndedShown, setIsEndedShown] = useState(false);
  const blocksRef = useRef<HTMLDivElement>(null);

  const { active, dated, future, ended } = groupGoals(goals, entries, today);
  const isTodayShown = active.length > 0 || dated.length > 0;
  const sessions = getSessions(goals, entries, today);
  const find = (id: string | undefined | null) => goals.find((goal) => goal.id === id);
  const markingGoal = find(marking?.goal.id);
  const deletingGoal = find(deletingId);
  const scheduleGoal = find(scheduleGoalId);

  // Отмеченная строка исчезает, а кнопки над списком выключаются
  const keepFocus = () => focusIfLost(() => blocksRef.current);

  const addButton = (
    <Button variant="primary" onClick={guardEdit(() => setIsCreating(true))}>
      <PlusIcon />
      Добавить задачу
    </Button>
  );

  const renderList = (list: Goal[]) => (
    <ul className={styles.list}>
      {list.map((goal) => (
        <GoalCard
          key={goal.id}
          goal={goal}
          entries={entries}
          today={today}
          onDelete={guardEdit(() => setDeletingId(goal.id))}
        />
      ))}
    </ul>
  );

  return (
    <div className={styles.page}>
      <PageTitle text="Задачи" />
      <div className={styles.header}>
        <h1>Задачи</h1>
        {goals.length > 0 && addButton}
      </div>

      {goals.length === 0 && (
        <section className={styles.empty}>
          <p>Добавьте первую задачу: например, похудеть к лету или сходить к врачу 10 февраля</p>
          {addButton}
        </section>
      )}

      {(isTodayShown || sessions.unmarked.length > 0) && (
        <div
          ref={blocksRef}
          className={styles.blocks}
          role="group"
          aria-label="Отметки"
          tabIndex={-1}
        >
          {isTodayShown && (
            <TodayBlock items={getTodayItems(goals, entries, today, now)} today={today} onMark={guardEdit(setMarking)} />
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

      {active.length > 0 && (
        <section className={styles.group} aria-labelledby="active-title">
          <h2 id="active-title">Текущие задачи</h2>
          {renderList(active)}
        </section>
      )}
      {dated.length > 0 && (
        <section className={styles.group} aria-labelledby="dated-title">
          <h2 id="dated-title">По датам</h2>
          {renderList(dated)}
        </section>
      )}
      {future.length > 0 && (
        <section className={styles.group} aria-labelledby="future-title">
          <h2 id="future-title">Ещё не начались</h2>
          {renderList(future)}
        </section>
      )}
      {ended.length > 0 && (
        <section className={styles.group} aria-labelledby="ended-title">
          <div className={styles.groupHeader}>
            <h2 id="ended-title">Завершённые: {ended.length}</h2>
            <Button variant="quiet" onClick={() => setIsEndedShown(!isEndedShown)}>
              {isEndedShown ? 'Скрыть' : 'Показать'}
            </Button>
          </div>
          {isEndedShown && renderList(ended)}
        </section>
      )}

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
