import { useSyncExternalStore } from 'react';

/** Запоминает на этом устройстве, что подсказку уже видели. */
function createSeenFlag(key: string) {
  const listeners = new Set<() => void>();

  const read = (): boolean => {
    try {
      return localStorage.getItem(key) !== null;
    } catch {
      return false;
    }
  };

  let isSeen = read();

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };

  return {
    useSeen: () => useSyncExternalStore(subscribe, () => isSeen),
    markSeen: () => {
      if (isSeen) return;
      isSeen = true;
      listeners.forEach((listener) => listener());
      try {
        localStorage.setItem(key, 'yes');
      } catch {
        // Хранилище запрещено: подсказка появится ещё раз после обновления страницы
      }
    },
  };
}

/** Знакомство с приложением */
export const { useSeen: useGuideSeen, markSeen: markGuideSeen } = createSeenFlag('ritmo:guideSeen');

/** Предложение войти через Google */
export const { useSeen: useLoginHintSeen, markSeen: markLoginHintSeen } =
  createSeenFlag('ritmo:loginHintSeen');
