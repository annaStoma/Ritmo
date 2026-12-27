import { useState } from 'react';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DialogPresence } from '../../components/DialogPresence';
import { PlusIcon } from '../../components/icons';
import { PageTitle } from '../../components/PageTitle';
import { plural } from '../../components/plural';
import { guardEdit } from '../../components/useSyncWarning';
import { useToday } from '../../components/useToday';
import { removePeriod, sortPeriods } from '../../domain/periods';
import type { Period } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { PeriodCard } from './PeriodCard';
import { PeriodDialog } from './PeriodDialog';
import { UserName } from './UserName';
import styles from './PeriodsPage.module.scss';

type OpenDialog = { type: 'create' } | { type: 'edit' | 'delete'; period: Period } | null;

export function PeriodsPage() {
  const { periods, goals, entries } = useAppStore((state) => state.data);
  const update = useAppStore((state) => state.update);
  const today = useToday();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);

  const getGoals = (period: Period) => goals.filter((goal) => goal.periodId === period.id);

  const describeContents = (period: Period) => {
    const ids = new Set(getGoals(period).map((goal) => goal.id));
    const entryCount = entries.filter((entry) => ids.has(entry.goalId)).length;
    if (ids.size === 0) return 'Целей в нём нет.';
    return `Вместе с ним удалятся ${plural(ids.size, 'цель', 'цели', 'целей')} и ${plural(entryCount, 'отметка', 'отметки', 'отметок')}.`;
  };

  const addButton = (
    <Button variant="primary" onClick={guardEdit(() => setDialog({ type: 'create' }))}>
      <PlusIcon />
      Добавить срок
    </Button>
  );

  return (
    <div className={styles.page}>
      <PageTitle text="Сроки выполнения задач" />
      <UserName />
      <div className={styles.header}>
        <h1>Сроки выполнения задач</h1>
        {periods.length > 0 && addButton}
      </div>

      {periods.length === 0 ? (
        <section className={styles.empty}>
          <p>Выберите срок, а потом цели на него</p>
          {addButton}
        </section>
      ) : (
        <ul className={styles.list}>
          {sortPeriods(periods, today).map((period) => (
            <PeriodCard
              key={period.id}
              period={period}
              goals={getGoals(period)}
              today={today}
              onEdit={guardEdit(() => setDialog({ type: 'edit', period }))}
              onDelete={guardEdit(() => setDialog({ type: 'delete', period }))}
            />
          ))}
        </ul>
      )}

      <DialogPresence>
        {dialog?.type === 'create' && <PeriodDialog today={today} onClose={close} />}
      </DialogPresence>
      <DialogPresence>
        {dialog?.type === 'edit' && (
          <PeriodDialog period={dialog.period} today={today} onClose={close} />
        )}
      </DialogPresence>
      <DialogPresence>
        {dialog?.type === 'delete' && (
          <ConfirmDialog
            title={`Удалить срок «${dialog.period.name}»?`}
            confirmLabel="Удалить"
            onConfirm={() => update((data) => removePeriod(data, dialog.period.id))}
            onClose={close}
          >
            <p>{describeContents(dialog.period)} Отменить удаление нельзя.</p>
          </ConfirmDialog>
        )}
      </DialogPresence>
    </div>
  );
}
