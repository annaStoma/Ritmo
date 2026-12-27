import type { AppData } from '../domain/types';

export interface DataStorage {
  /** null, если данных ещё нет. CorruptedDataError, если они есть, но прочитать их нельзя. */
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
  /** Сообщает, что данные изменили в другом месте, например в соседней вкладке. */
  subscribe?(onChange: () => void): void;
}

export class CorruptedDataError extends Error {
  /** Исходный текст, чтобы его можно было скачать */
  readonly raw: string;

  constructor(message: string, raw: string) {
    super(message);
    this.name = 'CorruptedDataError';
    this.raw = raw;
  }
}
