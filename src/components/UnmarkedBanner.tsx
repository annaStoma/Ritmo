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
  const { periods, goals, entries } = useAppStore((state) => state.data);
  const today = useToday();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isPostponed, setIsPostponed] = useState(false);
  const groups = useMemo(
    () => countUnmarked(periods, goals, entries, today),
    [periods, goals, entries, today],
  );

  // На странице срока эти дни и так собраны в блоке «Не забудьте отметить»
  const visible = groups.filter(({ period }) => pathname !== `/periods/${period.id}`);
  if (isPostponed || visible.length === 0) return null;

  const count = visible.reduce((total, group) => total + group.count, 0);
  const names = [...new Set(visible.flatMap((group) => group.goals.map((goal) => `«${goal.name}»`)))];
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
        {visible.map(({ period }) => (
          <Button
            key={period.id}
            variant="primary"
            onClick={() => void navigate(`/periods/${period.id}`)}
          >
            <span className={styles.name}>
              Отметить{visible.length > 1 && `: ${period.name}`}
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}
