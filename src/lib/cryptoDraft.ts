// Checkout draft for the multi-page crypto flow (checkout → coin → network → deposit).
// The checkout validates the customer's details once, keeps them here, and the network
// page creates the order from them with exactly the body the checkout used to send.
// One sessionStorage key, 30-minute lifetime, bound to one package id.
import type { CouponCheck, CreateOrderBody, PaymentMethodCode } from './types';
import { countryByIso, localDigits, type Country } from '../data/countries';

const KEY = 'pg_checkout_draft';
const TTL_MS = 30 * 60 * 1000;

export interface GuestDetails { name: string; phone: string; countryIso: string; email: string }
export type DraftCoupon = CouponCheck & { code: string };

export interface CheckoutDraft {
  v: 1;
  packageId: number;
  savedAt: number;
  method: 'arrows';
  /** null when the customer was signed in (the token identifies them). */
  guest: GuestDetails | null;
  coupon: DraftCoupon | null;
}

export function saveDraft(d: Omit<CheckoutDraft, 'v' | 'savedAt' | 'method'>) {
  const full: CheckoutDraft = { v: 1, savedAt: Date.now(), method: 'arrows', ...d };
  try { sessionStorage.setItem(KEY, JSON.stringify(full)); } catch { /* private mode: the flow falls back to checkout */ }
}

export function clearDraft() {
  try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}

const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);

function isDraft(v: unknown): v is CheckoutDraft {
  if (!v || typeof v !== 'object') return false;
  const d = v as Record<string, unknown>;
  if (d.v !== 1 || !num(d.packageId) || !num(d.savedAt) || d.method !== 'arrows') return false;
  if (d.guest !== null) {
    const g = d.guest as Record<string, unknown> | undefined;
    if (!g || !str(g.name, 120) || !str(g.phone, 32) || !str(g.countryIso, 2) || !str(g.email, 254)) return false;
  }
  if (d.coupon !== null) {
    const c = d.coupon as Record<string, unknown> | undefined;
    if (!c || !str(c.code, 50) || !num(c.discount_amount) || !num(c.final_price)) return false;
  }
  return true;
}

/** The draft for this package, if it is still fresh; stale or foreign drafts are dropped. */
export function loadDraft(packageId: number): CheckoutDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const d: unknown = JSON.parse(raw);
    if (!isDraft(d) || Date.now() - d.savedAt > TTL_MS || d.savedAt > Date.now() + 60_000) { clearDraft(); return null; }
    return d.packageId === packageId ? d : null;
  } catch { return null; }
}

/** Numeric route param → package id, or null (never echoed into a URL unvalidated). */
export function parsePackageId(raw: string | undefined): number | null {
  return raw && /^\d{1,9}$/.test(raw) ? Number(raw) : null;
}

export function draftCountry(g: GuestDetails): Country | undefined {
  return countryByIso(g.countryIso);
}

/**
 * createOrder body — the single definition used by the card checkout and the crypto
 * network page, so both send what the checkout always sent.
 */
export function buildOrderBody(o: {
  packageId: number;
  method: PaymentMethodCode;
  currency: string | null;
  couponCode: string | null;
  signedIn: boolean;
  userName?: string | null;
  guest: { name: string; phone: string; dial: string; email: string } | null;
}): CreateOrderBody {
  const origin = window.location.origin;
  return {
    package_id: o.packageId,
    payment_method: o.method,
    coupon_code: o.couponCode,
    ...(o.method === 'arrows' && o.currency ? { currency: o.currency } : {}),
    // The API keeps only the host and appends /payment/callback itself.
    ...(origin.startsWith('https://') ? { return_url: origin } : {}),
    ...(o.signedIn
      ? (o.userName ? { customer_name: o.userName } : {})
      : o.guest ? {
          customer_name: o.guest.name.trim(),
          // Contract §5: local number + country code with '+'. Phone is required; email is optional.
          customer_phone: localDigits(o.guest.phone),
          customer_country_code: `+${o.guest.dial}`,
          ...(o.guest.email.trim() ? { customer_email: o.guest.email.trim().toLowerCase() } : {}),
        } : {}),
  };
}
