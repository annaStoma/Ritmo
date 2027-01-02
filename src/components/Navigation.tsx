import { Link, useLocation } from 'react-router';
import { GuideControl } from './GuideControl';
import { TasksIcon, WeekIcon } from './icons';
import styles from './Navigation.module.scss';

const SECTIONS = [
  {
    to: '/',
    label: 'Задачи',
    Icon: TasksIcon,
    // Страница задачи тоже в этом разделе
    isActive: (path: string) => path === '/' || path.startsWith('/tasks/'),
  },
  {
    to: '/week',
    label: 'Неделя',
    Icon: WeekIcon,
    isActive: (path: string) => path === '/week',
  },
];

/** Разделы приложения: слева, а на узком экране внизу. */
export function Navigation() {
  const { pathname } = useLocation();
  return (
    <nav className={styles.navigation} aria-label="Разделы">
      {SECTIONS.map(({ to, label, Icon, isActive }) => (
        <Link
          key={to}
          to={to}
          aria-current={pathname === to ? 'page' : isActive(pathname) ? 'true' : undefined}
        >
          <span className={styles.icon}>
            <Icon />
          </span>
          {label}
        </Link>
      ))}
      <GuideControl iconClassName={styles.icon} />
    </nav>
  );
}
