// Turns raw API rows into what the dashboard shows: one subscription list
// (user_packages + package_subscriptions), bot names/images from the catalog,
// days-left maths and order totals.
import { api } from '../../lib/api';
import { accountApi } from '../../lib/accountApi';
import { findPackage, type Catalog } from '../../lib/catalog';
import { localized, monthsOf, planKeyOf, toNumber } from '../../lib/format';
import { isFailed, isPaid } from '../../lib/store';
import { PRODUCTS, type Product } from '../../data/products';
import type { ApiNotification, Lang, PackageOrder, SubscriptionsResponse } from '../../lib/types';
import { useResource } from './resource';

const DAY = 86_400_000;

// ---------------------------------------------------------------- shared reads

export const KEYS = { profile: 'profile', subs: 'subs', orders: 'orders', unread: 'unread', notifications: 'notifications', files: 'files' } as const;

export const useProfile = () => useResource(KEYS.profile, () => api.profile().then(r => r.user));
export const useSubscriptions = () => useResource(KEYS.subs, api.subscriptions);
export const useOrders = () => useResource(KEYS.orders, () => api.orders().then(r => r?.package_orders?.items ?? []));
export const useUnread = () => useResource(KEYS.unread, () => accountApi.unreadCount().then(r => toNumber(r?.unread_count)));
export const useFiles = () => useResource(KEYS.files, () => accountApi.files().then(r => r?.files ?? []));

export interface NotificationPage { items: ApiNotification[]; page: number; lastPage: number; total: number }
export const NOTIFICATIONS_PER_PAGE = 20;
export const fetchNotifications = (page = 1) => accountApi.notifications(page, NOTIFICATIONS_PER_PAGE).then(env => ({
  items: Array.isArray(env.data) ? env.data : [],
  page: env.meta?.current_page ?? page,
  lastPage: env.meta?.last_page ?? 1,
  total: env.meta?.total ?? (Array.isArray(env.data) ? env.data.length : 0),
}));
export const useNotifications = () => useResource<NotificationPage>(KEYS.notifications, () => fetchNotifications(1));

// ---------------------------------------------------------------- dates

export function parseDate(v: string | null | undefined): number {
  if (!v) return NaN;
  return new Date(v.includes('T') || v.includes('Z') ? v : v.replace(' ', 'T')).getTime();
}

export function daysLeft(end: string | null | undefined): number | null {
  const e = parseDate(end);
  return Number.isFinite(e) ? Math.max(0, Math.ceil((e - Date.now()) / DAY)) : null;
}

const RTF: Partial<Record<Lang, Intl.RelativeTimeFormat>> = {};
/** "2 hours ago" / "منذ ساعتين" — Latin digits in both languages, like the rest of the site. */
export function relativeTime(v: string | null | undefined, lang: Lang): string {
  const t = parseDate(v);
  if (!Number.isFinite(t)) return '';
  const rtf = RTF[lang] ??= new Intl.RelativeTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en', { numeric: 'auto' });
  const s = Math.round((t - Date.now()) / 1000);
  const abs = Math.abs(s);
  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(s / 86400), 'day');
  if (abs < 86400 * 365) return rtf.format(Math.round(s / (86400 * 30)), 'month');
  return rtf.format(Math.round(s / (86400 * 365)), 'year');
}

// ---------------------------------------------------------------- bot names

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export interface PackageInfo {
  name: string;
  plan: string | null;
  slug: string | null;
  product: Product | null;
  months: number | null;
}

type T = (k: string, o?: Record<string, unknown>) => string;

/**
 * Bot name, plan label and static product (for BotImage) for a package id.
 * Uses the live catalog first; falls back to the category (= bot) name the
 * API sends with the row, matched against the static bots.
 */
export function describePackage(
  bots: Catalog | null, packageId: number | null | undefined, categoryName: unknown, time: string | null | undefined, t: T, lang: Lang,
): PackageInfo {
  const hit = bots && packageId ? findPackage(bots, packageId) : null;
  if (hit) {
    const p = hit.bot.product;
    return {
      name: lang === 'ar' ? p.nameAr : p.nameEn,
      plan: hit.plan.key ? t(`pricing.${hit.plan.key}`) : hit.plan.months ? t('pricing.months', { count: hit.plan.months }) : null,
      slug: p.slug, product: p, months: hit.plan.months,
    };
  }
  const cat = localized(categoryName as string | Record<string, string> | null, lang);
  const product = cat ? PRODUCTS.find(p => norm(p.nameEn) === norm(cat) || norm(p.nameAr) === norm(cat)) ?? null : null;
  const key = time ? planKeyOf(time) : null;
  const months = time ? monthsOf(time) : null;
  return {
    name: product ? (lang === 'ar' ? product.nameAr : product.nameEn) : cat,
    plan: key ? t(`pricing.${key}`) : months ? t('pricing.months', { count: months }) : null,
    slug: product?.slug ?? null, product, months,
  };
}

// ---------------------------------------------------------------- subscriptions

export interface SubRow {
  /** "l12" = user_packages row (purchases), "s3" = package_subscriptions row (GET user/subscriptions/{id} works). */
  key: string;
  source: 'legacy' | 'modern';
  id: number;
  packageId: number | null;
  categoryName: unknown;
  time: string | null;
  start: string | null;
  end: string | null;
  active: boolean;
  daysLeft: number | null;
  totalDays: number | null;
  /** 0–1 share of the period already used. */
  used: number;
  paid: number | null;
  original: number | null;
  discount: number;
}

function periodOf(start: string | null, end: string | null) {
  const s = parseDate(start);
  const e = parseDate(end);
  const span = e - s;
  const totalDays = Number.isFinite(span) && span > 0 ? Math.max(1, Math.round(span / DAY)) : null;
  const used = totalDays ? Math.min(1, Math.max(0, (Date.now() - s) / span)) : 0;
  return { totalDays, used, daysLeft: daysLeft(end) };
}

export function subRows(res: SubscriptionsResponse | undefined | null): SubRow[] {
  if (!res) return [];
  // Paid package orders activate rows in user_packages ("legacy_subscriptions") —
  // the source of truth for purchased bots. package_subscriptions rows are only
  // shown for packages that have no user_packages row, to avoid duplicates.
  const legacy: SubRow[] = (res.legacy_subscriptions ?? []).map(s => ({
    key: `l${s.id}`, source: 'legacy', id: s.id, packageId: s.package_id ?? s.package?.id ?? null,
    categoryName: s.package?.category?.name ?? null, time: null,
    start: s.start_at, end: s.expire_at, active: !!s.is_active,
    paid: s.paid_amount != null ? toNumber(s.paid_amount) : null,
    original: s.original_price != null ? toNumber(s.original_price) : null,
    discount: toNumber(s.discount_amount),
    ...periodOf(s.start_at, s.expire_at),
  }));
  const covered = new Set<number | null>(legacy.map(l => l.packageId));
  const modern: SubRow[] = (res.subscriptions ?? []).filter(s => !covered.has(s.package?.id ?? null)).map(s => ({
    key: `s${s.id}`, source: 'modern', id: s.id, packageId: s.package?.id ?? null,
    categoryName: s.package?.category?.name ?? null, time: s.package?.time ?? null,
    start: s.start_date ?? null, end: s.end_date ?? null, active: !!s.is_active,
    paid: s.paid_amount != null ? toNumber(s.paid_amount) : null,
    original: s.original_price != null ? toNumber(s.original_price) : null,
    discount: toNumber(s.discount_amount),
    ...periodOf(s.start_date ?? null, s.end_date ?? null),
  }));
  return [...legacy, ...modern].sort((a, b) =>
    Number(b.active) - Number(a.active)
    || (a.active ? (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9) : parseDate(b.end) - parseDate(a.end)));
}

// ---------------------------------------------------------------- orders

export type OrderBucket = 'paid' | 'pending' | 'failed';
export function bucketOf(o: PackageOrder): OrderBucket {
  return isPaid(o.payment_status) ? 'paid' : isFailed(o.payment_status) ? 'failed' : 'pending';
}

export const orderDate = (o: PackageOrder) => o.created_at ?? o.date ?? null;

export function orderInfo(bots: Catalog | null, o: PackageOrder, t: T, lang: Lang): PackageInfo {
  return describePackage(bots, o.package?.id, o.package?.category?.name, o.package?.time, t, lang);
}

export function methodKey(m: string | null | undefined): 'card' | 'crypto' | null {
  if (!m) return null;
  if (m === 'arrows' || m === 'crypto') return 'crypto';
  return 'card';
}

export function orderTotals(orders: PackageOrder[] | undefined) {
  const list = orders ?? [];
  const paid = list.filter(o => isPaid(o.payment_status));
  return { count: list.length, paidCount: paid.length, spent: paid.reduce((n, o) => n + toNumber(o.price), 0) };
}
