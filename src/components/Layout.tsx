import { Outlet } from 'react-router';
import { useAppStore } from '../store/useAppStore';
import { Header } from './Header';
import styles from './Layout.module.scss';
import { LoadError } from './LoadError';
import { SaveError } from './SaveError';

export function Layout() {
  const loadState = useAppStore((state) => state.loadState);

  return (
    <>
      <Header />
      <main className={styles.main}>
        {loadState.status === 'loading' && <p role="status">Загрузка…</p>}
        {loadState.status === 'ready' && (
          <>
            <SaveError />
            <Outlet />
          </>
        )}
        {(loadState.status === 'corrupted' || loadState.status === 'failed') && (
          <LoadError state={loadState} />
        )}
      </main>
    </>
  );
}
