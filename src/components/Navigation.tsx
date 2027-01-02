import { Link, useLocation } from 'react-router';
import styles from './Navigation.module.scss';

const SECTIONS = [
  {
    to: '/',
    label: 'Сроки выполнения задач',
    // Страницы срока и цели тоже в этом разделе
    isActive: (path: string) => path === '/' || path.startsWith('/periods/'),
  },
  { to: '/week', label: 'Планы на неделю', isActive: (path: string) => path === '/week' },
];

/** Разделы приложения в шапке. */
export function Navigation() {
  const { pathname } = useLocation();
  return (
    <nav className={styles.navigation} aria-label="Разделы">
      {SECTIONS.map(({ to, label, isActive }) => (
        <Link
          key={to}
          to={to}
          aria-current={pathname === to ? 'page' : isActive(pathname) ? 'true' : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
