import { SyncError } from './googleAuth';

const FILE_NAME = 'ritmo-data.json';
/** Имя другое, поэтому find эту копию не находит */
const BACKUP_NAME = 'ritmo-data-копия-до-обновления.json';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FIELDS = 'id,headRevisionId';

export interface Account {
  id: string;
  email: string;
  /** Имя из аккаунта Google. Нет в связях, сохранённых до появления имени */
  name?: string;
}

export interface RemoteFile {
  id: string;
  /** Меняется при каждой записи */
  revision: string;
}

/** Файл в облаке. Отдельный интерфейс, чтобы проверять синхронизацию без Google. */
export interface RemoteStorage {
  getAccount(token: string): Promise<Account>;
  /** null, если файла ещё нет */
  find(token: string): Promise<RemoteFile | null>;
  read(token: string, id: string): Promise<string>;
  create(token: string, text: string): Promise<RemoteFile>;
  write(token: string, id: string, text: string): Promise<RemoteFile>;
  /** Кладёт рядом копию файла. Приложение её больше не читает и не меняет */
  backup(token: string, text: string): Promise<unknown>;
}

/** Доступ закончился или его отозвали: нужно войти снова. */
export class AccessExpiredError extends Error {}

/** Запрос не дошёл: скорее всего, нет интернета. */
export class OfflineError extends Error {}

async function request(token: string, url: string, init: RequestInit = {}): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: 'no-store',
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new OfflineError();
  }
  if (response.status === 401) throw new AccessExpiredError();
  if (!response.ok) throw new SyncError(`Google Диск ответил ошибкой ${response.status}.`);
  return response;
}

async function requestFile(token: string, url: string, init: RequestInit): Promise<RemoteFile> {
  return toFile((await (await request(token, url, init)).json()) as DriveFile);
}

interface DriveFile {
  id: string;
  headRevisionId?: string;
}

const toFile = ({ id, headRevisionId = '' }: DriveFile): RemoteFile => ({ id, revision: headRevisionId });

function createFile(token: string, name: string, text: string): Promise<RemoteFile> {
  const boundary = `ritmo-${crypto.getRandomValues(new Uint32Array(2)).join('')}`;
  const parts = [JSON.stringify({ name, mimeType: 'application/json' }), text];
  const body = parts
    .map((part) => `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${part}\r\n`)
    .join('');
  return requestFile(token, `${UPLOAD}?uploadType=multipart&fields=${FIELDS}`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: `${body}--${boundary}--`,
  });
}

export const googleDrive: RemoteStorage = {
  async getAccount(token) {
    const response = await request(token, `${API}/about?fields=user(permissionId,emailAddress,displayName)`);
    const { user } = (await response.json()) as {
      user: { permissionId: string; emailAddress?: string; displayName?: string };
    };
    return {
      id: user.permissionId,
      email: user.emailAddress ?? '',
      ...(user.displayName && { name: user.displayName }),
    };
  },

  async find(token) {
    const query = new URLSearchParams({
      q: `name = '${FILE_NAME}' and trashed = false`,
      // Если файл случайно создали два устройства сразу, оба возьмут более старый
      orderBy: 'createdTime',
      fields: `files(${FIELDS})`,
      pageSize: '1',
    });
    const response = await request(token, `${API}/files?${query}`);
    const { files } = (await response.json()) as { files: DriveFile[] };
    return files[0] ? toFile(files[0]) : null;
  },

  async read(token, id) {
    return (await request(token, `${API}/files/${id}?alt=media`)).text();
  },

  create: (token, text) => createFile(token, FILE_NAME, text),

  backup: (token, text) => createFile(token, BACKUP_NAME, text),

  write(token, id, text) {
    return requestFile(token, `${UPLOAD}/${id}?uploadType=media&fields=${FIELDS}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: text,
    });
  },
};
