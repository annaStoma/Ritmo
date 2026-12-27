import { expect, it } from 'vitest';
import type { SyncStatus } from './createSync';
import { getSyncWarning } from './syncWarning';

const HOUR = 60 * 60 * 1000;
const now = Date.now();
const get = (status: SyncStatus, hours: number | null, isOnline = true) =>
  getSyncWarning({ status, syncedAt: hours === null ? null : now - hours * HOUR, isOnline, now });

it('без входа через Google ничего не требует', () => {
  expect(get('off', null)).toBeNull();
});

it('первые сутки только напоминает, что доступ закончился', () => {
  expect(get('synced', 23)).toBeNull();
  expect(get('needsLogin', 23)).toBe('expired');
  expect(get('needsLogin', 23, false)).toBeNull();
});

it('через сутки закрывает изменения, даже если вкладку не закрывали', () => {
  expect(get('needsLogin', 25)).toBe('locked');
  expect(get('synced', 25)).toBe('locked');
  expect(get('syncing', 25)).toBe('locked');
  expect(get('needsLogin', null)).toBe('locked');
});

it('не закрывает изменения, если синхронизироваться не получится', () => {
  expect(get('needsLogin', 25, false)).toBe('unreachable');
  expect(get('offline', 25)).toBe('unreachable');
  expect(get('error', 25)).toBe('unreachable');
});
