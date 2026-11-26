import type { Lang, PackageTime } from './types';

export function toNumber(v: unknown): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
}

/** USD, Latin digits in both languages (matches the rest of the site). */
export function money(v: unknown): string {
  const n = toNumber(v);
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

/** Wrap a left-to-right token (price, code) for use inside translated RTL sentences. */
export function ltr(s: string): string {
  return `\u2066${s}\u2069`;
}

export function date(v: string | null | undefined, lang: Lang): string {
  if (!v) return '—';
  const d = new Date(v.includes('T') || v.includes('Z') ? v : v.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Months covered by a package (null when the API time is custom/unknown). */
export function monthsOf(time: PackageTime): number | null {
  const m = /^(\d+)month$/.exec(time);
  return m ? Number(m[1]) : null;
}

/** Static plan key in src/data/products.ts for a package duration. */
export function planKeyOf(time: PackageTime): 'monthly' | 'semi' | 'annual' | null {
  const m = monthsOf(time);
  return m === 1 ? 'monthly' : m === 6 ? 'semi' : m === 12 ? 'annual' : null;
}

/** Localised plain-text value of a {ar,en} or string field. */
export function localized(v: string | Record<string, string> | null | undefined, lang: Lang): string {
  if (!v) return '';
  if (typeof v === 'string') {
    // user/subscriptions legacy rows carry the category name as a JSON string.
    if (v.trim().startsWith('{')) {
      try { return localized(JSON.parse(v) as Record<string, string>, lang); } catch { return v; }
    }
    return v;
  }
  return v[lang] ?? v.en ?? v.ar ?? '';
}
