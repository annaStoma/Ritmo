import type { AppData } from '../domain/types';
import { parseAppData } from './appDataJson';
import type { DataStorage } from './DataStorage';

const KEY = 'ritmo:tasks';
/** Данные до того, как сроки убрали. Только читаем: это копия на случай, если понадобится вернуться */
const OLD_KEY = 'ritmo:data';

export class LocalStorageAdapter implements DataStorage {
  private readonly getStorage: () => Storage;

  /** Функция, а не сам объект: если хранилище запрещено, ошибку бросает уже обращение к нему. */
  constructor(getStorage: () => Storage = () => window.localStorage) {
    this.getStorage = getStorage;
  }

  // async превращает ошибки localStorage в отклонённый промис, как у будущего облака
  // eslint-disable-next-line @typescript-eslint/require-await
  async load(): Promise<AppData | null> {
    const storage = this.getStorage();
    const raw = storage.getItem(KEY) ?? storage.getItem(OLD_KEY);
    return raw === null ? null : parseAppData(raw);
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  async save(data: AppData): Promise<void> {
    this.getStorage().setItem(KEY, JSON.stringify(data));
  }

  /** Событие storage приходит только в другие вкладки. key равен null после localStorage.clear(). */
  subscribe(onChange: () => void): void {
    window.addEventListener('storage', (event) => {
      if (event.key === KEY || event.key === null) onChange();
    });
  }
}
