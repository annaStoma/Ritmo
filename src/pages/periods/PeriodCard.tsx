import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { Button } from '../../components/Button';
import { formatRange } from '../../components/formatDate';
import { getMixedTint } from '../../components/goalColors';
import { DeleteIcon, EditIcon } from '../../components/icons';
import { plural } from '../../components/plural';
import { ProgressBar } from '../../components/ProgressBar';
import { getCloseness, getPeriodProgress } from '../../domain/periods';
import type { Goal, ISODate, Period } from '../../domain/types';
import { getDeadlineColor } from './deadlineColor';
import styles from './PeriodCard.module.scss';
import { describeProgress } from './periodText';

interface PeriodCardProps {
  period: Period;
  goals: Goal[];
  today: ISODate;
  onEdit: () => void;
  onDelete: () => void;
}

export function PeriodCard({ period, goals, today, onEdit, onDelete }: PeriodCardProps) {
  const progress = getPeriodProgress(period, today);
  const style = {
    ...getMixedTint(goals.map((goal) => goal.color)),
    '--deadline': getDeadlineColor(progress),
    '--closeness': getCloseness(progress),
  } as CSSProperties;
  return (
    <li className={`${styles.card} ${styles[progress.phase]}`} style={style}>
      <div className={styles.top}>
        <div className={styles.heading}>
          <h2>
            <Link to={`/periods/${period.id}`} title={period.name}>
              {period.name}
            </Link>
          </h2>
          <p className={styles.secondary}>{formatRange(period)}</p>
        </div>
        <div className={styles.actions}>
          <Button variant="quiet" aria-label={`Изменить срок «${period.name}»`} onClick={onEdit}>
            <EditIcon />
          </Button>
          <Button variant="quietDanger" aria-label={`Удалить срок «${period.name}»`} onClick={onDelete}>
            <DeleteIcon />
          </Button>
        </div>
      </div>
      <div className={styles.progress}>
        <ProgressBar
          value={progress.passed / progress.total}
          label="Прошло времени"
          color="var(--deadline)"
        />
        <div className={styles.bottom}>
          <span className={styles.secondary}>{describeProgress(progress)}</span>
          <strong>{plural(goals.length, 'цель', 'цели', 'целей')}</strong>
        </div>
      </div>
    </li>
  );
}
