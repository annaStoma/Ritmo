import { format } from 'date-fns';
import { useSyncExternalStore } from 'react';
import { toISODate } from '../domain/dates';
import type { ISODate } from '../domain/types';

// Проверяем каждую секунду, чтобы часы не отставали. Перерисовка будет, только если значение новое
function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, 1000);
  // В фоновой вкладке таймеры замедляются, поэтому проверяем и при возвращении
  document.addEventListener('visibilitychange', onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

const getToday = () => toISODate(new Date());

const getTime = () => format(new Date(), 'HH:mm');

/** Сегодняшний день. Обновляется сам после полуночи. */
export function useToday(): ISODate {
  return useSyncExternalStore(subscribe, getToday);
}

/** Текущее время, HH:mm. */
export function useCurrentTime(): string {
  return useSyncExternalStore(subscribe, getTime);
}
