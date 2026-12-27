import { Link } from 'react-router';
import styles from './Header.module.scss';
import { SyncControl } from './SyncControl';
import { ThemeControl } from './ThemeControl';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.logo}>
          Ritmo
        </Link>
        <div className={styles.actions}>
          <SyncControl />
          <ThemeControl />
        </div>
      </div>
    </header>
  );
}
