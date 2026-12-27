import { fromISODate, toISODate } from '../domain/dates';
import type { ISODate } from '../domain/types';

export const DATE_FORMAT = 'DD.MM.YYYY';

/** «1.4.2027» превращает в 2027-04-01. null, пока дата не введена целиком или её нет в календаре. */
export function parseDateText(text: string): ISODate | null {
  const match = /^(\d{1,2})[./\s-](\d{1,2})[./\s-](\d{4})$/.exec(text.trim());
  const [, day = '', month = '', year = ''] = match ?? [];
  const date = match ? `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}` : text;
  const parsed = fromISODate(date);
  return !Number.isNaN(parsed.getTime()) && toISODate(parsed) === date ? date : null;
}
