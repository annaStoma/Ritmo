import { useSyncExternalStore } from 'react';
import { CITIES } from './timeZoneCities';
import { formatOffset, getOffsetMinutes, getZonedNow, isTimeZone, type Now } from './zonedTime';

/** auto берёт пояс устройства и меняется вместе с ним, иначе это пояс вида Europe/Moscow. */
export type TimeZoneChoice = 'auto' | (string & {});

const KEY = 'ritmo:timeZone';

const listeners = new Set<() => void>();

function readChoice(): TimeZoneChoice {
  try {
    const value = localStorage.getItem(KEY);
    return value && isTimeZone(value) ? value : 'auto';
  } catch {
    return 'auto';
  }
}

let choice = readChoice();

function apply(next: TimeZoneChoice): void {
  choice = next;
  listeners.forEach((listener) => listener());
}

// Пояс поменяли в другой вкладке
window.addEventListener('storage', (event) => {
  if (event.key === KEY || event.key === null) apply(readChoice());
});

export function setTimeZone(next: TimeZoneChoice): void {
  apply(next);
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Хранилище запрещено: пояс поменяется только до обновления страницы
  }
}

export function subscribeToTimeZone(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Каждый раз заново: в поездке пояс устройства меняется, пока страница открыта. */
export const getDeviceZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Сегодняшняя дата и время там, где выбрано в настройках. */
export const getNow = (): Now =>
  getZonedNow(choice === 'auto' ? getDeviceZone() : choice, new Date());

export const useTimeZoneChoice = () => useSyncExternalStore(subscribeToTimeZone, () => choice);

const findCity = (zone: string) => CITIES.find(([id]) => id === zone);

/** Первый город пояса: «Москва». Если его нет в списке, название из браузера: «Asia/Dili». */
export const getCityName = (zone: string): string => findCity(zone)?.[1].split(',')[0] ?? zone;

/** «Москва, UTC+3» */
export const describeZone = (zone: string): string =>
  `${getCityName(zone)}, ${formatOffset(zone, new Date())}`;

/** Города с запада на восток. zone добавляем, даже если его нет в списке. */
export function getZoneOptions(zone: string): { value: string; label: string }[] {
  const now = new Date();
  const options = CITIES.map(([value, city, country]) => ({
    value,
    label: `${city}${city === country ? '' : `, ${country}`} (${formatOffset(value, now)})`,
  }));
  if (!findCity(zone)) options.push({ value: zone, label: `${zone} (${formatOffset(zone, now)})` });
  return options.sort((a, b) => getOffsetMinutes(a.value, now) - getOffsetMinutes(b.value, now));
}
