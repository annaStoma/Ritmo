import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { formatDate, formatRange } from '../../components/formatDate';
import type { ISODate } from '../../domain/types';
import type { WeekItem } from '../../domain/week';
import { STATE_NAMES } from '../goal/dayText';
import { getItemTime, getItemTitle } from './weekText';
import styles from './WeekItemDialog.module.scss';

function getAction({ day, state }: WeekItem, today: ISODate): string {
  if (state !== 'planned' && state !== 'unmarked') return 'Изменить отметку';
  return day.date <= today ? 'Отметить' : 'Перенести';
}

interface WeekItemDialogProps {
  item: WeekItem;
  today: ISODate;
  /** Нет, если день нельзя ни отметить, ни перенести */
  onMark?: (() => void) | undefined;
  onClose: () => void;
}

/** Подробности дела и переход к его задаче. */
export function WeekItemDialog({ item, today, onMark, onClose }: WeekItemDialogProps) {
  const navigate = useNavigate();
  const { goal, day, state } = item;
  const title = getItemTitle(item);
  const time = getItemTime(item).toLowerCase();
  return (
    <Dialog
      title={goal.name}
      onClose={onClose}
      footer={
        <>
          <Button
            onClick={() => void navigate(`/tasks/${goal.id}`, { state: { date: day.date } })}
          >
            Открыть задачу
          </Button>
          {onMark && (
            <Button variant="primary" onClick={onMark}>
              {getAction(item, today)}
            </Button>
          )}
        </>
      }
    >
      <dl className={styles.details}>
        {goal.kind !== 'dates' && (
          <div>
            <dt>Срок задачи</dt>
            <dd>{formatRange(goal)}</dd>
          </div>
        )}
        <div>
          <dt>Когда</dt>
          <dd>
            {formatDate(day.date, 'EEEE, d MMMM')}, {time}
          </dd>
        </div>
        {title && (
          <div>
            <dt>{goal.kind === 'savings' ? 'Сумма' : 'Занятие'}</dt>
            <dd>{title}</dd>
          </div>
        )}
        <div>
          <dt>Отметка</dt>
          <dd>{state === 'planned' ? 'Пока нет' : STATE_NAMES[state]}</dd>
        </div>
      </dl>
    </Dialog>
  );
}
