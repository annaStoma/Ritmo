import { useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useAppStore } from '../store/useAppStore';
import { Header } from './Header';
import styles from './Layout.module.scss';
import { LoadError } from './LoadError';
import { SaveError } from './SaveError';

export function Layout() {
  const loadState = useAppStore((state) => state.loadState);
  const { pathname } = useLocation();

  // Новая страница открывается сверху. Layout-эффект, чтобы календарь мог прокрутить после него
  // Скобки обязательны: в новых браузерах scrollTo возвращает промис, а React ждёт функцию очистки
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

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
