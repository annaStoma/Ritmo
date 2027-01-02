import { Link, useLocation } from 'react-router';
import { useAppStore } from '../store/useAppStore';
import styles from './Header.module.scss';
import { Logo } from './Logo';
import { Navigation } from './Navigation';
import { SettingsControl } from './SettingsControl';
import { SyncControl } from './SyncControl';
import { UserName } from './UserName';

/** На широком экране это колонка слева и строка сверху, на узком одна строка и разделы внизу. */
export function Header() {
  const name = useAppStore((state) => state.data.userName);
  const isTasksPage = useLocation().pathname === '/';
  return (
    <header className={styles.header}>
      <div className={styles.side}>
        <Link to="/" className={styles.logo}>
          <span>
            <Logo />
          </span>
          Ritmo
        </Link>
        <Navigation />
        <div className={styles.settings}>
          <SettingsControl />
        </div>
      </div>
      <div className={styles.bar}>
        <SyncControl />
        <UserName />
        {isTasksPage && name && <p className={styles.greeting}>Привет, {name}!</p>}
      </div>
    </header>
  );
}
