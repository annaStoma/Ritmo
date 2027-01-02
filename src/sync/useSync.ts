import { useAppStore } from '../store/useAppStore';
import { createSync } from './createSync';
import { loadGoogle, requestToken } from './googleAuth';
import { googleDrive } from './googleDrive';

/**
 * Пробная версия с задачами вместо сроков. Синхронизация выключена: формат данных новый, и на
 * сайте, который открыт на других устройствах, файл с Диска перестал бы читаться.
 * Перед публикацией выбрать для новых данных другой файл на Диске и убрать этот флаг.
 */
export const IS_TRIAL: boolean = true;

const CLIENT_ID = IS_TRIAL
  ? undefined
  : (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined);

/** false, пока в .env нет Client ID */
export const isSyncAvailable = Boolean(CLIENT_ID);

export const useSync = createSync({
  app: useAppStore,
  remote: googleDrive,
  requestToken: (email) => requestToken(CLIENT_ID ?? '', email),
  // Обращаемся к localStorage только в момент вызова: он может быть запрещён
  storage: {
    getItem: (key) => {
      // Прежняя связь с Диском остаётся нетронутой
      if (IS_TRIAL) return null;
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      if (!IS_TRIAL) localStorage.setItem(key, value);
    },
    removeItem: (key) => {
      if (!IS_TRIAL) localStorage.removeItem(key);
    },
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
