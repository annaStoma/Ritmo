import { Link } from 'react-router';
import { DataActions } from './DataActions';
import styles from './Header.module.scss';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link to="/" className={styles.logo}>
          Ritmo
        </Link>
        <DataActions />
      </div>
    </header>
  );
}
