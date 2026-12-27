import { useAppStore } from '../store/useAppStore';
import { createSync } from './createSync';
import { loadGoogle, requestToken } from './googleAuth';
import { googleDrive } from './googleDrive';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

/** false, пока в .env нет Client ID */
export const isSyncAvailable = Boolean(CLIENT_ID);

export const useSync = createSync({
  app: useAppStore,
  remote: googleDrive,
  requestToken: (email) => requestToken(CLIENT_ID ?? '', email),
  // Обращаемся к localStorage только в момент вызова: он может быть запрещён
  storage: {
    getItem: (key) => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: (key) => localStorage.removeItem(key),
  },
  runExclusive: (run) =>
    'locks' in navigator ? navigator.locks.request('ritmo-sync', run) : run(),
});

/** Синхронизирует при открытии, при возвращении на вкладку и когда появился интернет. */
export function startSync(): void {
  if (!isSyncAvailable) return;
  const sync = () => void useSync.getState().sync();
  // Ошибку покажем, если пользователь нажмёт на вход
  loadGoogle().catch(() => undefined);
  sync();
  window.addEventListener('online', sync);
  document.addEventListener('visibilitychange', () => {
    // Перед уходом отправляем то, что ещё ждёт паузы
    if (document.visibilityState === 'visible' || useSync.getState().hasUnsaved()) sync();
  });
}
