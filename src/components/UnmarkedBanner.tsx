import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { countUnmarked } from '../domain/sessions';
import { useAppStore } from '../store/useAppStore';
import { Button } from './Button';
import { focusIfLost, getMain } from './focusIfLost';
import { plural } from './plural';
import styles from './UnmarkedBanner.module.scss';
import { useToday } from './useToday';

/** Напоминает о прошедших днях без отметки. После «Позже» не показывается до следующего открытия. */
export function UnmarkedBanner() {
  const { goals, entries } = useAppStore((state) => state.data);
  const today = useToday();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isPostponed, setIsPostponed] = useState(false);
  const { goals: unmarkedGoals, count } = useMemo(
    () => countUnmarked(goals, entries, today),
    [goals, entries, today],
  );

  // В списке задач эти дни и так собраны в блоке «Не забудьте отметить»
  if (isPostponed || count === 0 || pathname === '/') return null;

  const names = unmarkedGoals.map((goal) => `«${goal.name}»`);
  return (
    <div className={styles.banner} role="status">
      <p>
        <strong>Вы забыли отметить {plural(count, 'день', 'дня', 'дней')}.</strong>{' '}
        {names.slice(0, 3).join(', ')}
        {names.length > 3 && ` и ещё ${names.length - 3}`}. Пока такие дни считаются несделанными.
      </p>
      <div className={styles.actions}>
        <Button
          variant="quiet"
          onClick={() => {
            setIsPostponed(true);
            focusIfLost(getMain);
          }}
        >
          Позже
        </Button>
        <Button variant="primary" onClick={() => void navigate('/')}>
          Отметить
        </Button>
      </div>
    </div>
  );
}
