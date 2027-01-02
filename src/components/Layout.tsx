import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useAppStore } from '../store/useAppStore';
import { focusIfLost, getMain } from './focusIfLost';
import { Header } from './Header';
import styles from './Layout.module.scss';
import { LoadError } from './LoadError';
import { SaveError } from './SaveError';
import { PageBackground } from './PageBackground';
import { ScrollTopButton } from './ScrollTopButton';
import { SyncErrorBanner } from './SyncErrorBanner';
import { SyncReminder } from './SyncReminder';
import { UnmarkedBanner } from './UnmarkedBanner';

/** Страница плавно появляется. */
function showSmoothly(page: HTMLElement | null): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  page?.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], {
    duration: 280,
    easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  });
}

export function Layout() {
  const loadState = useAppStore((state) => state.loadState);
  const { pathname } = useLocation();

  const previousPath = useRef(pathname);
  const pageRef = useRef<HTMLDivElement>(null);

  // Новая страница открывается сверху. Layout-эффект, чтобы календарь мог прокрутить после него
  // Скобки обязательны: в новых браузерах scrollTo возвращает промис, а React ждёт функцию очистки
  useLayoutEffect(() => {
    showSmoothly(pageRef.current);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    // Ссылка, по которой перешли, исчезла: дальше Tab идёт с начала новой страницы
    focusIfLost(getMain);
  }, [pathname]);

  return (
    <div className={styles.window}>
      <PageBackground />
      <Header />
      <main className={styles.main} tabIndex={-1}>
        {loadState.status === 'loading' && <p role="status">Загрузка…</p>}
        {loadState.status === 'ready' && (
          <>
            <SaveError />
            <SyncErrorBanner />
            <UnmarkedBanner />
            <div ref={pageRef} className={styles.page}>
              <Outlet />
            </div>
            <ScrollTopButton />
            <SyncReminder />
          </>
        )}
        {(loadState.status === 'corrupted' || loadState.status === 'failed') && (
          <LoadError state={loadState} />
        )}
      </main>
    </div>
  );
}
