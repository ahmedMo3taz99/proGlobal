import type { Lang, PackageTime } from './types';

/** Route ids must be plain positive integers ("12"), anything else is a not-found. */
export const isNumericId = (v: string | null | undefined): v is string => !!v && /^[1-9]\d{0,18}$/.test(v);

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

/**
 * Epoch ms for an API date. The API runs in UTC and sends "Y-m-d H:i:s" without a
 * zone for some columns (user_packages.start_at/expire_at): read those as UTC.
 * ISO strings with Z or ±hh:mm keep their zone; a bare "Y-m-d" is UTC in JS already.
 */
export function parseApiDate(v: string | null | undefined): number {
  if (!v) return NaN;
  const s = v.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(s).getTime();
  const iso = s.replace(' ', 'T');
  return new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`).getTime();
}

export function date(v: string | null | undefined, lang: Lang): string {
  const t = parseApiDate(v);
  if (Number.isNaN(t)) return '—';
  const d = new Date(t);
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
  if (typeof v !== 'object' && typeof v !== 'string') return String(v);
  if (typeof v === 'string') {
    // user/subscriptions legacy rows carry the category name as a JSON string.
    if (v.trim().startsWith('{')) {
      try { return localized(JSON.parse(v) as Record<string, string>, lang); } catch { return v; }
    }
    return v;
  }
  const out = v[lang] ?? v.en ?? v.ar;
  // Never hand an object (nested translations, bad payloads) to React.
  return typeof out === 'string' ? out : '';
}
