import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { getSyncWarning, type SyncWarning } from '../sync/syncWarning';
import { isSyncAvailable, useSync } from '../sync/useSync';

const EVENTS = ['online', 'offline', 'focus'];

function subscribe(onChange: () => void): () => void {
  const unsubscribe = useSync.subscribe(onChange);
  // Сутки могут пройти, пока вкладка открыта
  const timer = setInterval(onChange, 30_000);
  for (const event of EVENTS) window.addEventListener(event, onChange);
  return () => {
    unsubscribe();
    clearInterval(timer);
    for (const event of EVENTS) window.removeEventListener(event, onChange);
  };
}

export function readSyncWarning(): SyncWarning | null {
  if (!isSyncAvailable) return null;
  const { status, syncedAt } = useSync.getState();
  return getSyncWarning({ status, syncedAt, isOnline: navigator.onLine, now: Date.now() });
}

export const useSyncWarning = () => useSyncExternalStore(subscribe, readSyncWarning);

/** Открыто ли окно «Сначала синхронизируйте» */
export const useEditLock = create(() => ({ isOpen: false }));

/** Действие, которое меняет данные. Если они слишком старые, вместо него откроется предупреждение. */
export const guardEdit =
  <Args extends unknown[]>(action: (...args: Args) => void) =>
  (...args: Args): void => {
    if (readSyncWarning() === 'locked') useEditLock.setState({ isOpen: true });
    else action(...args);
  };
