import { useSyncExternalStore } from 'react';

/** system повторяет тему системы и меняется вместе с ней. */
export type ThemeChoice = 'system' | 'light' | 'dark';

// Тот же ключ читает скрипт в index.html: он ставит тему до первой отрисовки
const KEY = 'ritmo:theme';

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

function readChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  } catch {
    return 'system';
  }
}

let choice = readChoice();

function apply(next: ThemeChoice): void {
  choice = next;
  const system = systemDark.matches ? 'dark' : 'light';
  document.documentElement.dataset.theme = choice === 'system' ? system : choice;
  listeners.forEach((listener) => listener());
}

systemDark.addEventListener('change', () => apply(choice));
// Тему поменяли в другой вкладке
window.addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) apply(readChoice());
});

export function setTheme(next: ThemeChoice): void {
  apply(next);
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Хранилище запрещено: тема поменяется только до обновления страницы
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Какая тема сейчас на экране. */
export const useTheme = () =>
  useSyncExternalStore(subscribe, () =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );

export const useThemeChoice = () => useSyncExternalStore(subscribe, () => choice);
