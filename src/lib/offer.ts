// Coupon offer from the promotion popup (same flow as the Pro Traders popup):
// "Claim" stores {code, ends_at}; the checkout pre-fills and validates it.
import type { CouponOffer } from './types';

const CLAIM_KEY = 'pg-coupon-offer';

export const validCode = (c: unknown): c is string => typeof c === 'string' && /^[A-Z0-9_-]{2,50}$/i.test(c);

export function isLiveOffer(o: CouponOffer | null | undefined): o is CouponOffer {
  return !!o && validCode(o.code) && Number(o.value) > 0 && Date.parse(o.ends_at) > Date.now();
}

export function claimOffer(o: CouponOffer) {
  try { localStorage.setItem(CLAIM_KEY, JSON.stringify({ code: o.code.toUpperCase(), ends_at: o.ends_at })); } catch { /* blocked */ }
}

/** The claimed code while its offer is still running, else null (and the stale claim is dropped). */
/** The offer is single-use: forget the claimed code once an order has been placed with it. */
export function clearClaim() {
  try { localStorage.removeItem(CLAIM_KEY); } catch { /* blocked */ }
}

export function claimedCode(): string | null {
  try {
    const raw = localStorage.getItem(CLAIM_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { code?: unknown; ends_at?: unknown };
    if (validCode(s.code) && typeof s.ends_at === 'string' && Date.parse(s.ends_at) > Date.now()) return s.code.toUpperCase();
    localStorage.removeItem(CLAIM_KEY);
  } catch { /* corrupt or blocked */ }
  return null;
}

/** Pages where the popup never shows (checkout, payment, auth, account). */
export const PRIVATE_PATHS = /^\/(checkout|payment|login|register|forgot-password|account)(\/|$)/;
