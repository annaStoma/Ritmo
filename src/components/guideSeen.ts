import { useSyncExternalStore } from 'react';

const KEY = 'ritmo:guideSeen';

const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

let isSeen = read();

/** Знакомство с приложением само открывается только один раз. */
export function markGuideSeen(): void {
  if (isSeen) return;
  isSeen = true;
  listeners.forEach((listener) => listener());
  try {
    localStorage.setItem(KEY, 'yes');
  } catch {
    // Хранилище запрещено: знакомство откроется ещё раз после обновления страницы
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useGuideSeen = () => useSyncExternalStore(subscribe, () => isSeen);
