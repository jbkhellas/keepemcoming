/**
 * Accent- and case-insensitive key used for searching and for spotting
 * duplicates, so "καφες", "Καφές" and "ΚΑΦΕΣ" are all the same thing.
 */
export function searchKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ς/g, 'σ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every word of the query has to appear somewhere in the name. */
export function matches(nameKey: string, query: string): boolean {
  return searchKey(query)
    .split(' ')
    .every((word) => nameKey.includes(word));
}

/** Sorts "Table 2" before "Table 10". */
export function compareNames(a: string, b: string): number {
  const as = searchKey(a).match(/\d+|\D+/g) ?? [];
  const bs = searchKey(b).match(/\d+|\D+/g) ?? [];
  for (let i = 0; i < Math.min(as.length, bs.length); i++) {
    const numeric = /^\d/.test(as[i]) && /^\d/.test(bs[i]);
    const diff = numeric ? Number(as[i]) - Number(bs[i]) : as[i] < bs[i] ? -1 : as[i] > bs[i] ? 1 : 0;
    if (diff !== 0) return diff;
  }
  return as.length - bs.length;
}
