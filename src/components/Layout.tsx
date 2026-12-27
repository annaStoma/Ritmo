import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useAppStore } from '../store/useAppStore';
import { focusIfLost, getMain } from './focusIfLost';
import { Header } from './Header';
import styles from './Layout.module.scss';
import { LoadError } from './LoadError';
import { SaveError } from './SaveError';
import { SyncErrorBanner } from './SyncErrorBanner';

export function Layout() {
  const loadState = useAppStore((state) => state.loadState);
  const { pathname } = useLocation();

  const previousPath = useRef(pathname);

  // Новая страница открывается сверху. Layout-эффект, чтобы календарь мог прокрутить после него
  // Скобки обязательны: в новых браузерах scrollTo возвращает промис, а React ждёт функцию очистки
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    // Ссылка, по которой перешли, исчезла: дальше Tab идёт с начала новой страницы
    focusIfLost(getMain);
  }, [pathname]);

  return (
    <>
      <Header />
      <main className={styles.main} tabIndex={-1}>
        {loadState.status === 'loading' && <p role="status">Загрузка…</p>}
        {loadState.status === 'ready' && (
          <>
            <SaveError />
            <SyncErrorBanner />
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
