import type { SyncStatus } from './createSync';

/** Сколько можно менять данные без синхронизации */
const MAX_AGE = 24 * 60 * 60 * 1000;

/**
 * expired: доступ Google закончился, но данные ещё свежие.
 * locked: синхронизации не было больше суток, менять данные нельзя.
 * unreachable: её тоже давно не было, но сейчас она и не получится, поэтому менять можно.
 */
export type SyncWarning = 'expired' | 'locked' | 'unreachable';

interface SyncInfo {
  status: SyncStatus;
  /** null, если синхронизации ещё не было */
  syncedAt: number | null;
  isOnline: boolean;
  now: number;
}

export function getSyncWarning({ status, syncedAt, isOnline, now }: SyncInfo): SyncWarning | null {
  if (status === 'off') return null;
  if (syncedAt !== null && now - syncedAt <= MAX_AGE) {
    return status === 'needsLogin' && isOnline ? 'expired' : null;
  }
  return !isOnline || status === 'offline' || status === 'error' ? 'unreachable' : 'locked';
}
