import { useSyncExternalStore } from 'react';
import { toISODate } from '../domain/dates';
import type { ISODate } from '../domain/types';

function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, 60_000);
  // В фоновой вкладке таймеры замедляются, поэтому проверяем и при возвращении
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

const getToday = () => toISODate(new Date());

/** Сегодняшний день. Обновляется сам после полуночи. */
export function useToday(): ISODate {
  return useSyncExternalStore(subscribe, getToday);
}
