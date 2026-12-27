import { create } from 'zustand';
import type { AppData } from '../domain/types';
import { CorruptedDataError, type DataStorage } from '../storage/DataStorage';

export type LoadState =
  | { status: 'loading' }
  | { status: 'ready' }
  /** Данные есть, но повреждены. raw нужен, чтобы скачать их как есть */
  | { status: 'corrupted'; message: string; raw: string }
  /** Хранилище недоступно */
  | { status: 'failed' };

export interface AppState {
  loadState: LoadState;
  data: AppData;
  saveFailed: boolean;
  load: () => Promise<void>;
  /** Меняет данные и сохраняет их. Пока данные не загружены, ничего не делает. */
  update: (change: (data: AppData) => AppData) => void;
  /** Заменяет все данные, в том числе повреждённые. Только после подтверждения. */
  replaceData: (data: AppData) => void;
  save: () => Promise<void>;
}

export const EMPTY_DATA: AppData = { version: 1, periods: [], goals: [], entries: [] };

export function createAppStore(storage: DataStorage) {
  // Сохраняем по очереди, чтобы медленный старый запрос не затёр новые данные
  let queue = Promise.resolve();

  const read = async (): Promise<Partial<AppState>> => {
    try {
      const data = await storage.load();
      return { data: data ?? EMPTY_DATA, loadState: { status: 'ready' } };
    } catch (error) {
      return {
        loadState:
          error instanceof CorruptedDataError
            ? { status: 'corrupted', message: error.message, raw: error.raw }
            : { status: 'failed' },
      };
    }
  };

  const store = create<AppState>()((set, get) => ({
    loadState: { status: 'loading' },
    data: EMPTY_DATA,
    saveFailed: false,

    load: async () => {
      set({ loadState: { status: 'loading' } });
      set(await read());
    },

    update: (change) => {
      if (get().loadState.status !== 'ready') return;
      set({ data: change(get().data) });
      void get().save();
    },

    replaceData: (data) => {
      set({ data, loadState: { status: 'ready' } });
      void get().save();
    },

    save: () => {
      queue = queue.then(async () => {
        try {
          await storage.save(get().data);
          set({ saveFailed: false });
        } catch {
          set({ saveFailed: true });
        }
      });
      return queue;
    },
  }));

  // Без статуса loading, чтобы не закрывались открытые окна
  storage.subscribe?.(() => {
    queue = queue.then(async () => {
      // Несохранённые изменения этой вкладки не выбрасываем: о них уже есть предупреждение
      if (!store.getState().saveFailed) store.setState(await read());
    });
  });

  return store;
}
