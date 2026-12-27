import { useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { PlusIcon } from '../../components/icons';
import { plural } from '../../components/plural';
import { useToday } from '../../components/useToday';
import { removePeriod, sortPeriods } from '../../domain/periods';
import type { Period } from '../../domain/types';
import { useAppStore } from '../../store/useAppStore';
import { PeriodCard } from './PeriodCard';
import { PeriodDialog } from './PeriodDialog';
import styles from './PeriodsPage.module.scss';

type OpenDialog = { type: 'create' } | { type: 'edit' | 'delete'; period: Period } | null;

export function PeriodsPage() {
  const { periods, goals, entries } = useAppStore((state) => state.data);
  const update = useAppStore((state) => state.update);
  const today = useToday();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const close = () => setDialog(null);

  const getGoals = (period: Period) => goals.filter((goal) => goal.periodId === period.id);

  const describeContents = (period: Period) => {
    const ids = new Set(getGoals(period).map((goal) => goal.id));
    const entryCount = entries.filter((entry) => ids.has(entry.goalId)).length;
    if (ids.size === 0) return 'Целей в нём нет.';
    return `Вместе с ним удалятся ${plural(ids.size, 'цель', 'цели', 'целей')} и ${plural(entryCount, 'отметка', 'отметки', 'отметок')}.`;
  };

  const handleDelete = (period: Period) => {
    update((data) => removePeriod(data, period.id));
    // Кнопка, которая открыла окно, исчезает вместе с карточкой
    setTimeout(() => headingRef.current?.focus());
  };

  const addButton = (
    <Button variant="primary" onClick={() => setDialog({ type: 'create' })}>
      <PlusIcon />
      Добавить период
    </Button>
  );

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 ref={headingRef} tabIndex={-1}>
          Периоды
        </h1>
        {periods.length > 0 && addButton}
      </div>

      {periods.length === 0 ? (
        <section className={styles.empty}>
          <p>Выберите период, а потом цели на него</p>
          {addButton}
        </section>
      ) : (
        <ul className={styles.list}>
          {sortPeriods(periods, today).map((period) => (
            <PeriodCard
              key={period.id}
              period={period}
              goalCount={getGoals(period).length}
              today={today}
              onEdit={() => setDialog({ type: 'edit', period })}
              onDelete={() => setDialog({ type: 'delete', period })}
            />
          ))}
        </ul>
      )}

      {dialog?.type === 'create' && <PeriodDialog today={today} onClose={close} />}
      {dialog?.type === 'edit' && (
        <PeriodDialog period={dialog.period} today={today} onClose={close} />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog
          title={`Удалить период «${dialog.period.name}»?`}
          confirmLabel="Удалить"
          onConfirm={() => handleDelete(dialog.period)}
          onClose={close}
        >
          <p>{describeContents(dialog.period)} Отменить удаление нельзя.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
