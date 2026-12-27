import { useSyncExternalStore } from 'react';
import { getMain } from './focusIfLost';
import { UpIcon } from './icons';
import styles from './ScrollTopButton.module.scss';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => window.removeEventListener('scroll', onChange);
}

const isFarFromTop = () => window.scrollY > 400;

/** Стрелка наверх. Появляется, когда страницу прокрутили. */
export function ScrollTopButton() {
  const isShown = useSyncExternalStore(subscribe, isFarFromTop);
  return (
    <button
      type="button"
      className={`${styles.button} ${isShown ? styles.shown : ''}`}
      aria-label="Наверх"
      onClick={() => {
        // Кнопка исчезнет, поэтому фокус переносим в начало страницы
        getMain()?.focus({ preventScroll: true });
        window.scrollTo({ top: 0 });
      }}
    >
      <UpIcon />
    </button>
  );
}
