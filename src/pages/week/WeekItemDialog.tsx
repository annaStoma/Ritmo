import { useNavigate } from 'react-router';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { formatDate, formatRange } from '../../components/formatDate';
import type { Period } from '../../domain/types';
import type { WeekItem } from '../../domain/week';
import { STATE_NAMES } from '../goal/dayText';
import { getItemTime, getItemTitle } from './weekText';
import styles from './WeekItemDialog.module.scss';

interface WeekItemDialogProps {
  item: WeekItem;
  period: Period;
  onClose: () => void;
}

/** К какому сроку относится дело и переход туда. */
export function WeekItemDialog({ item, period, onClose }: WeekItemDialogProps) {
  const navigate = useNavigate();
  const { goal, day, state } = item;
  const title = getItemTitle(item);
  const time = getItemTime(item).toLowerCase();
  const periodPath = `/periods/${period.id}`;
  return (
    <Dialog
      title={goal.name}
      onClose={onClose}
      footer={
        <>
          <Button onClick={() => void navigate(`${periodPath}/goals/${goal.id}`)}>
            Открыть цель
          </Button>
          <Button variant="primary" onClick={() => void navigate(periodPath)}>
            Перейти к сроку
          </Button>
        </>
      }
    >
      <dl className={styles.details}>
        <div>
          <dt>Срок</dt>
          <dd>
            <strong>{period.name}</strong>
            <span>{formatRange(period)}</span>
          </dd>
        </div>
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
