import type { Language } from './strings.ts';

/** Prices are integer cents everywhere, so totals never pick up rounding errors. */

/** Accepts "3", "3.5" and "3,50". Returns null for anything that isn't a price. */
export function parsePrice(input: string): number | null {
  const match = /^(\d{0,6})(?:[.,](\d{0,2}))?$/.exec(input.replace(/[\s€]/g, ''));
  if (!match || (!match[1] && !match[2])) return null;
  return Number(match[1] || 0) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export function priceToInput(cents: number, language: Language): string {
  const separator = language === 'el' ? ',' : '.';
  return `${Math.floor(cents / 100)}${separator}${String(cents % 100).padStart(2, '0')}`;
}

export function formatMoney(cents: number, language: Language): string {
  const thousands = language === 'el' ? '.' : ',';
  const [whole, decimals] = priceToInput(cents, language).split(/[.,]/);
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, thousands);
  return language === 'el' ? `${grouped},${decimals}\u00a0€` : `€${grouped}.${decimals}`;
}
