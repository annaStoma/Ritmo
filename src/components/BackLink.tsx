import type { ReactNode } from 'react';
import { Link } from 'react-router';
import styles from './BackLink.module.scss';
import { BackIcon } from './icons';

/** Ссылка на страницу уровнем выше, над заголовком. */
export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className={styles.link}>
      <BackIcon />
      {children}
    </Link>
  );
}
