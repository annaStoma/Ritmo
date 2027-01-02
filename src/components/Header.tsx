import { Link } from 'react-router';
import styles from './Header.module.scss';
import { Logo } from './Logo';
import { Navigation } from './Navigation';
import { SettingsControl } from './SettingsControl';
import { SyncControl } from './SyncControl';
import { UserName } from './UserName';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.logo} aria-label="Ritmo">
          <Logo />
          <span>Ritmo</span>
        </Link>
        <Navigation />
        <div className={styles.actions}>
          <SyncControl />
          <SettingsControl />
          <UserName />
        </div>
      </div>
    </header>
  );
}
