import { useSyncExternalStore } from 'react';
import type { ISODate } from '../domain/types';
import { getNow, subscribeToTimeZone } from './timeZone';

// Проверяем каждую секунду, чтобы часы не отставали. Перерисовка будет, только если значение новое
function subscribe(onChange: () => void): () => void {
  const timer = setInterval(onChange, 1000);
  // В фоновой вкладке таймеры замедляются, поэтому проверяем и при возвращении
  document.addEventListener('visibilitychange', onChange);
  const unsubscribe = subscribeToTimeZone(onChange);
  return () => {
    unsubscribe();
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

const getToday = () => getNow().date;

const getTime = () => getNow().time;

/** Сегодняшний день. Обновляется сам после полуночи. */
export function useToday(): ISODate {
  return useSyncExternalStore(subscribe, getToday);
}

/** Текущее время, HH:mm. */
export function useCurrentTime(): string {
  return useSyncExternalStore(subscribe, getTime);
}
