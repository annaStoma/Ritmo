import { useSyncExternalStore } from 'react';

/** plain: обычный градиент из variables.scss, остальные рисует backgroundPainter.ts */
export const BACKGROUNDS = [
  { value: 'plain', label: 'Обычный' },
  { value: 'aurora', label: 'Сияние' },
  { value: 'smoke', label: 'Дым' },
  { value: 'grid', label: 'Сетка' },
  { value: 'waves', label: 'Волны' },
  { value: 'arcs', label: 'Радуга' },
  { value: 'sunset', label: 'Закат' },
] as const;

export type BackgroundChoice = (typeof BACKGROUNDS)[number]['value'];
export type AnimatedBackground = Exclude<BackgroundChoice, 'plain'>;

// Тот же ключ читает скрипт в index.html: он ставит основной цвет до первой отрисовки
const KEY = 'ritmo:background';

const listeners = new Set<() => void>();

function readChoice(): BackgroundChoice {
  try {
    const saved = localStorage.getItem(KEY);
    return BACKGROUNDS.find(({ value }) => value === saved)?.value ?? 'plain';
  } catch {
    return 'plain';
  }
}

let choice = readChoice();

function apply(next: BackgroundChoice): void {
  choice = next;
  // От фона зависит основной цвет, см. variables.scss
  document.documentElement.dataset.background = next;
  listeners.forEach((listener) => listener());
}

// Фон поменяли в другой вкладке
window.addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) apply(readChoice());
});

export function setBackground(next: BackgroundChoice): void {
  apply(next);
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Хранилище запрещено: фон поменяется только до обновления страницы
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useBackgroundChoice = () => useSyncExternalStore(subscribe, () => choice);
