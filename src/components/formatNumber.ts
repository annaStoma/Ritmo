const number = new Intl.NumberFormat('ru', { maximumFractionDigits: 2 });

export const formatNumber = (value: number) => number.format(value);

const cents = new Intl.NumberFormat('ru', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** «500 €», а с копейками «450,50 €» */
export const formatMoney = (value: number, currency: string) =>
  `${(Number.isInteger(value) ? number : cents).format(value)}\u00a0${currency}`;

const tenths = new Intl.NumberFormat('ru', { maximumFractionDigits: 1 });

/** «45%», а меньше одного процента «0,2%»: первые отметки тоже должны быть видны */
export function formatPercent(share: number): string {
  const percent = share * 100;
  if (percent <= 0 || percent >= 1) return `${Math.round(percent)}%`;
  return `${tenths.format(Math.max(0.1, percent))}%`;
}

/** Понимает «6 000» и «69,4». null, если это не число. */
export function parseNumber(text: string): number | null {
  const normalized = text.replace(/\s/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : null;
}
