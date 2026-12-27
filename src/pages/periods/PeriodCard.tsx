import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { formatRange } from '../../components/formatDate';
import { DeleteIcon, EditIcon } from '../../components/icons';
import { plural } from '../../components/plural';
import { ProgressBar } from '../../components/ProgressBar';
import { getPeriodProgress } from '../../domain/periods';
import type { ISODate, Period } from '../../domain/types';
import styles from './PeriodCard.module.scss';
import { describeProgress } from './periodText';

interface PeriodCardProps {
  period: Period;
  goalCount: number;
  today: ISODate;
  onEdit: () => void;
  onDelete: () => void;
}

export function PeriodCard({ period, goalCount, today, onEdit, onDelete }: PeriodCardProps) {
  const progress = getPeriodProgress(period, today);
  return (
    <li className={styles.card}>
      <div className={styles.top}>
        <div className={styles.heading}>
          <h2>
            <Link to={`/periods/${period.id}`}>{period.name}</Link>
          </h2>
          <p className={styles.secondary}>{formatRange(period)}</p>
        </div>
        <div className={styles.actions}>
          <Button variant="quiet" aria-label={`Изменить период «${period.name}»`} onClick={onEdit}>
            <EditIcon />
          </Button>
          <Button variant="quiet" aria-label={`Удалить период «${period.name}»`} onClick={onDelete}>
            <DeleteIcon />
          </Button>
        </div>
      </div>
      <div className={styles.progress}>
        <ProgressBar value={progress.passed / progress.total} label="Прошло времени" />
        <div className={styles.bottom}>
          <span className={styles.secondary}>{describeProgress(progress)}</span>
          <strong>{plural(goalCount, 'цель', 'цели', 'целей')}</strong>
        </div>
      </div>
    </li>
  );
}
