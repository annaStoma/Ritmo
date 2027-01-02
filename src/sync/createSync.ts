import type { StoreApi } from 'zustand';
import { create } from 'zustand';
import { isEqual, mergeData } from '../domain/merge';
import type { AppData } from '../domain/types';
import { parseAppData, serializeAppData, upgradeAppData } from '../storage/appDataJson';
import { CorruptedDataError } from '../storage/DataStorage';
import { EMPTY_DATA, type AppState } from '../store/createAppStore';
import { LoginCancelledError, SyncError, type Token } from './googleAuth';
import { AccessExpiredError, OfflineError, type Account, type RemoteStorage } from './googleDrive';

const LINK_KEY = 'ritmo:sync';
const TOKEN_KEY = 'ritmo:google-token';
/** Ждём паузу в изменениях, чтобы не отправлять файл на каждое нажатие */
const SAVE_DELAY = 1500;

/** Связь этого браузера с файлом на Диске. */
interface Link {
  account: Account;
  /** null до первой синхронизации. base это данные, которые тогда были в файле */
  last: {
    fileId: string;
    revision: string;
    base: AppData;
    at: number;
    /** Тогда файл был в формате прошлой версии приложения. Не хранится, видно по base */
    isOldFormat?: boolean;
  } | null;
}

/** version 1 это данные со сроками, до задач со своими датами. */
const isOldFormat = (data: unknown) => (data as { version: number }).version === 1;

export type SyncStatus = 'off' | 'syncing' | 'synced' | 'needsLogin' | 'offline' | 'error';

export interface SyncState {
  status: SyncStatus;
  account: Account | null;
  /** Время последней синхронизации в миллисекундах */
  syncedAt: number | null;
  error: string | null;
  /** Входит в Google, если доступ закончился, и синхронизирует. Вызывать по нажатию. */
  connect: () => Promise<void>;
  /** Синхронизирует, если доступ ещё действует. */
  sync: () => Promise<void>;
  /** Есть ли изменения, которых ещё нет на Диске */
  hasUnsaved: () => boolean;
  /** Выходит из аккаунта и удаляет данные из этого браузера. На Диске они остаются. */
  disconnect: () => Promise<void>;
  /** Дальше данные с Диска только добавятся: пустой браузер не посчитается удалением. */
  forgetLast: () => void;
}

interface Deps {
  app: Pick<StoreApi<AppState>, 'getState' | 'subscribe'>;
  remote: RemoteStorage;
  requestToken: (email?: string) => Promise<Token>;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  /** Не даёт двум вкладкам синхронизироваться одновременно */
  runExclusive?: <T>(run: () => Promise<T>) => Promise<T>;
}

export function createSync({
  app,
  remote,
  requestToken,
  storage,
  runExclusive = (run) => run(),
}: Deps) {
  const read = <T>(key: string): T | null => {
    try {
      return JSON.parse(storage.getItem(key) ?? 'null') as T | null;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: unknown) => storage.setItem(key, JSON.stringify(value));

  const readLink = (): Link | null => {
    const link = read<Link>(LINK_KEY);
    if (!link?.last) return link;
    // base могла сохранить прошлая версия приложения: без upgrade всё выглядело бы изменённым
    const { base } = link.last;
    return {
      ...link,
      last: { ...link.last, base: upgradeAppData(base), isOldFormat: isOldFormat(base) },
    };
  };
  const readToken = (): string | null => {
    const token = read<Token>(TOKEN_KEY);
    return token && token.expiresAt > Date.now() ? token.value : null;
  };

  const readRemote = async (token: string, id: string) => {
    try {
      const text = await remote.read(token, id);
      const data = parseAppData(text);
      return { data, oldText: isOldFormat(JSON.parse(text)) ? text : null };
    } catch (error) {
      if (!(error instanceof CorruptedDataError)) throw error;
      throw new SyncError(
        `Файл ritmo-data.json на Диске не читается. ${error.message} Прежнюю версию можно вернуть на Диске: «Управление версиями».`,
      );
    }
  };

  /** Одна синхронизация: скачать, объединить, показать, отправить. */
  const syncOnce = async (token: string, { account, last }: Link): Promise<void> => {
    const file = await remote.find(token);
    // Файл удалили или создали заново: сравнивать с прошлой синхронизацией уже нельзя
    const known = file && last?.fileId === file.id ? last : null;
    const isUnchanged = known?.revision === file?.revision && !known?.isOldFormat;
    const downloaded = file && !(known && isUnchanged) ? await readRemote(token, file.id) : null;
    const theirs = downloaded?.data ?? known?.base ?? null;
    const oldText = downloaded?.oldText;
    // До записи в новом формате: если копия не сохранится, файл останется прежним
    if (oldText) await remote.backup(token, oldText);

    // Данные берём только сейчас: пока файл скачивался, их могли изменить
    const local = app.getState().data;
    const merged = theirs ? mergeData(known?.base ?? null, local, theirs) : local;
    if (!isEqual(merged, local)) app.getState().update(() => merged);

    let saved = file;
    if (!saved) saved = await remote.create(token, serializeAppData(merged));
    else if (oldText || !isEqual(merged, theirs)) {
      saved = await remote.write(token, saved.id, serializeAppData(merged));
    }
    write(LINK_KEY, {
      account,
      last: { fileId: saved.id, revision: saved.revision, base: merged, at: Date.now() },
    } satisfies Link);
  };

  let queue: Promise<unknown> = Promise.resolve();
  /** Синхронизация и выход идут строго по очереди. */
  const enqueue = <T>(run: () => Promise<T>): Promise<T> => {
    const result = queue.then(() => runExclusive(run));
    queue = result.catch(() => undefined);
    return result;
  };

  const store = create<SyncState>()((set, get) => {
    const link = readLink();

    const fail = (error: unknown) => {
      if (error instanceof AccessExpiredError) {
        storage.removeItem(TOKEN_KEY);
        set({ status: 'needsLogin' });
      } else if (error instanceof OfflineError) {
        set({ status: 'offline' });
      } else {
        const text = error instanceof SyncError ? error.message : 'Не удалось синхронизировать данные.';
        set({ status: 'error', error: text });
      }
    };

    return {
      // С действующим доступом синхронизация начнётся сразу, кнопка мелькать не должна
      status: !link ? 'off' : readToken() ? 'syncing' : 'needsLogin',
      account: link?.account ?? null,
      syncedAt: link?.last?.at ?? null,
      error: null,

      connect: async () => {
        try {
          if (!readToken() || !readLink()) {
            const token = await requestToken(readLink()?.account.email);
            const account = await remote.getAccount(token.value);
            const linked = readLink()?.account;
            // Иначе данные одного человека попали бы на Диск другого
            if (linked && linked.id !== account.id) {
              throw new SyncError(
                `Здесь данные аккаунта ${linked.email}. Войдите в него или сначала выйдите из Google Диска.`,
              );
            }
            write(TOKEN_KEY, token);
            if (!linked) write(LINK_KEY, { account, last: null } satisfies Link);
            set({ account });
          }
        } catch (error) {
          if (!(error instanceof LoginCancelledError)) fail(error);
          return;
        }
        await get().sync();
        // После синхронизации: имя, сохранённое на Диске, важнее имени из аккаунта
        const name = get().account?.name;
        if (get().status === 'synced' && name && app.getState().data.userName === undefined) {
          app.getState().update((data) => ({ ...data, userName: name }));
        }
      },

      sync: () =>
        enqueue(async () => {
          const current = readLink();
          if (!current || app.getState().loadState.status !== 'ready') return;
          const token = readToken();
          if (!token) {
            set({ status: 'needsLogin' });
            return;
          }
          set({ status: 'syncing', error: null });
          try {
            await syncOnce(token, current);
            set({ status: 'synced', syncedAt: Date.now() });
          } catch (error) {
            fail(error);
          }
        }),

      hasUnsaved: () => !isEqual(readLink()?.last?.base, app.getState().data),

      disconnect: () =>
        enqueue(() => {
          // Сначала связь, потом данные: иначе очистка ушла бы на Диск как удаление
          storage.removeItem(LINK_KEY);
          storage.removeItem(TOKEN_KEY);
          set({ status: 'off', account: null, syncedAt: null, error: null });
          app.getState().update(() => EMPTY_DATA);
          return Promise.resolve();
        }),

      forgetLast: () => {
        const current = readLink();
        if (current) write(LINK_KEY, { ...current, last: null } satisfies Link);
      },
    };
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  app.subscribe((state, previous) => {
    if (state.data === previous.data || !readLink() || !store.getState().hasUnsaved()) return;
    clearTimeout(timer);
    timer = setTimeout(() => void store.getState().sync(), SAVE_DELAY);
  });

  return store;
}
