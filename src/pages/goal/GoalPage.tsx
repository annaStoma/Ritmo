import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '../../components/Button';
import { useToday } from '../../components/useToday';
import { useAppStore } from '../../store/useAppStore';
import { NotFoundPage } from '../NotFoundPage';
import { GoalDialog } from './GoalDialog';
import styles from './GoalPage.module.scss';

export function GoalPage() {
  const { periodId, goalId } = useParams();
  const { periods, goals } = useAppStore((state) => state.data);
  const navigate = useNavigate();
  const today = useToday();
  const [isEditing, setIsEditing] = useState(false);

  const period = periods.find((item) => item.id === periodId);
  const goal = goals.find((item) => item.id === goalId && item.periodId === periodId);
  if (!period || !goal) return <NotFoundPage title="Цель не найдена" />;

  return (
    <div>
      <Link to={`/periods/${period.id}`} className={styles.back}>
        {period.name}
      </Link>
      <div className={styles.header}>
        <div className={styles.heading}>
          <h1>{goal.name}</h1>
          <p className={styles.title}>{goal.title}</p>
          {goal.description && <p className={styles.description}>{goal.description}</p>}
        </div>
        <Button onClick={() => setIsEditing(true)}>Изменить цель</Button>
      </div>

      {isEditing && (
        <GoalDialog
          period={period}
          goal={goal}
          today={today}
          onClose={() => setIsEditing(false)}
          onDeleted={() => void navigate(`/periods/${period.id}`, { replace: true })}
        />
      )}
    </div>
  );
}
