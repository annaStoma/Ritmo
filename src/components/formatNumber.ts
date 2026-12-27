const number = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });

export const formatNumber = (value: number) => number.format(value);

export const formatMoney = (value: number, currency: string) => `${number.format(value)}\u00a0${currency}`;

export const formatPercent = (share: number) => `${Math.round(share * 100)}%`;

/** Понимает «6 000» и «69,4». null, если это не число. */
export function parseNumber(text: string): number | null {
  const normalized = text.replace(/\s/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null;
}
