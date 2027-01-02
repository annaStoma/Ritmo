import type { ISODate } from '../domain/types';

export interface Now {
  date: ISODate;
  /** HH:mm */
  time: string;
}

// Создавать форматтер дорого, а время проверяем каждую секунду
const formatters = new Map<string, Intl.DateTimeFormat>();

function getFormatter(zone: string): Intl.DateTimeFormat {
  const formatter =
    formatters.get(zone) ??
    new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'longOffset',
    });
  formatters.set(zone, formatter);
  return formatter;
}

const getParts = (zone: string, moment: Date) =>
  Object.fromEntries(
    getFormatter(zone)
      .formatToParts(moment)
      .map(({ type, value }) => [type, value]),
  ) as Record<Intl.DateTimeFormatPartTypes, string>;

/** Какие дата и время сейчас в этом часовом поясе. */
export function getZonedNow(zone: string, moment: Date): Now {
  const { year, month, day, hour, minute } = getParts(zone, moment);
  return { date: `${year}-${month}-${day}`, time: `${hour}:${minute}` };
}

/** Смещение с учётом летнего времени: «UTC+3», «UTC+5:30». */
export const formatOffset = (zone: string, moment: Date): string =>
  getParts(zone, moment)
    .timeZoneName.replace(/^GMT$/, 'GMT+0')
    .replace('GMT', 'UTC')
    .replace(/([+-])0/, '$1')
    .replace(':00', '');

/** Смещение в минутах, чтобы расположить пояса с запада на восток. */
export function getOffsetMinutes(zone: string, moment: Date): number {
  const [, sign, hours, minutes] =
    /([+-])(\d+):(\d+)/.exec(getParts(zone, moment).timeZoneName) ?? [];
  return (sign === '-' ? -1 : 1) * (Number(hours ?? 0) * 60 + Number(minutes ?? 0));
}

export function isTimeZone(zone: string): boolean {
  try {
    getFormatter(zone);
    return true;
  } catch {
    return false;
  }
}
