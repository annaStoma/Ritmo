/** Доступ только к файлам, которые создал сам Ritmo. Остальной Диск приложение не видит. */
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  error?: string;
}

interface GoogleOAuth {
  initTokenClient(config: {
    client_id: string;
    scope: string;
    prompt: string;
    login_hint?: string;
    callback: (response: TokenResponse) => void;
    error_callback: (error: { type: string }) => void;
  }): { requestAccessToken(): void };
  hasGrantedAllScopes(response: TokenResponse, scope: string): boolean;
}

declare global {
  interface Window {
    google?: { accounts: { oauth2: GoogleOAuth } };
  }
}

export interface Token {
  value: string;
  /** Время в миллисекундах */
  expiresAt: number;
}

/** Пользователь сам закрыл окно Google: это не ошибка. */
export class LoginCancelledError extends Error {}

/** Текст этой ошибки можно показать как есть. */
export class SyncError extends Error {}

let script: Promise<void> | null = null;

/** Загружаем заранее: если ждать загрузку после нажатия, браузер может не дать открыть окно. */
export function loadGoogle(): Promise<void> {
  script ??= new Promise<void>((resolve, reject) => {
    const element = document.createElement('script');
    element.src = SCRIPT_URL;
    element.async = true;
    element.onload = () => resolve();
    element.onerror = () => {
      script = null;
      element.remove();
      reject(new SyncError('Не удалось связаться с Google. Проверьте интернет.'));
    };
    document.head.append(element);
  });
  return script;
}

/** Открывает окно Google. Вызывать только по нажатию. */
export async function requestToken(clientId: string, email?: string): Promise<Token> {
  if (!window.google) await loadGoogle();
  const oauth = window.google?.accounts.oauth2;
  if (!oauth) throw new SyncError('Не удалось связаться с Google. Проверьте интернет.');

  return new Promise((resolve, reject) => {
    const client = oauth.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      // Согласие спрашивается только в первый раз
      prompt: '',
      login_hint: email,
      callback: (response) => {
        if (response.error === 'access_denied') reject(new LoginCancelledError());
        else if (!response.access_token) reject(new SyncError('Google не дал доступ. Попробуйте ещё раз.'));
        else if (!oauth.hasGrantedAllScopes(response, SCOPE)) {
          reject(new SyncError('Нет доступа к Диску. Войдите ещё раз и поставьте галочку доступа к файлам Ritmo.'));
        } else {
          // Минута запаса, чтобы доступ не закончился посреди запроса
          const lifetime = Number(response.expires_in ?? 0) * 1000 - 60_000;
          resolve({ value: response.access_token, expiresAt: Date.now() + lifetime });
        }
      },
      error_callback: ({ type }) =>
        reject(
          type === 'popup_closed'
            ? new LoginCancelledError()
            : new SyncError('Браузер не открыл окно Google. Разрешите всплывающие окна для этого сайта.'),
        ),
    });
    client.requestAccessToken();
  });
}
