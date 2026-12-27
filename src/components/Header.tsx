import { Link } from 'react-router';
import styles from './Header.module.scss';
import { SyncControl } from './SyncControl';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.logo}>
          Ritmo
        </Link>
        <SyncControl />
      </div>
    </header>
  );
}
