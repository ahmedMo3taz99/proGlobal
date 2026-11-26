import { ACCOUNT_KEYS, invalidate, orderKey } from './accountCache';
import { clearClaim } from './offer';
import type { CreatedOrder } from './types';
import { toNumber } from './format';

export const CRYPTO_CURRENCIES: { code: string; label: string; net: string }[] = [
  { code: 'USDT_TRC20', label: 'USDT', net: 'TRC20' },
  { code: 'USDT_ERC20', label: 'USDT', net: 'ERC20' },
  { code: 'USDC_ERC20', label: 'USDC', net: 'ERC20' },
  { code: 'USDC_SOL', label: 'USDC', net: 'Solana' },
  { code: 'BTC', label: 'BTC', net: 'Bitcoin' },
  { code: 'ETH', label: 'ETH', net: 'Ethereum' },
  { code: 'TRX', label: 'TRX', net: 'Tron' },
  { code: 'SOL', label: 'SOL', net: 'Solana' },
];

const CRYPTO_URI = /^(bitcoin|ethereum|eth|tron|solana):/i;
const ADDRESS_RE = /^[A-Za-z0-9]{20,120}$/;

/**
 * Wallet transfer details for an Arrows (crypto) order. They come only from
 * our own createPackageOrder response, never from the URL: a link carrying
 * someone else's address must not be able to render a payment screen.
 * (The API has no endpoint that returns an order's crypto address again.)
 */
export interface CryptoPayment {
  orderId: number;
  scheme: string;
  address: string;
  currency: string;
  amount: number | null;
  usd: number;
}

export type OrderNext =
  | { kind: 'activated'; orderId: number }
  | { kind: 'crypto'; payment: CryptoPayment }
  | { kind: 'redirect'; url: string }
  | { kind: 'none' };

/**
 * What to do with a createPackageOrder response — same rules as the
 * Pro Traders website (PaymentPage.tsx): activated/zero-amount orders go
 * straight to the callback, crypto URIs (bitcoin:/ethereum:/tron:/solana:)
 * open the in-site wallet screen, anything else is a hosted payment page.
 */
export function nextStepFor(order: CreatedOrder, currency: string): OrderNext {
  const url = (order.payment_url || order.redirect_url || '').trim();
  // Zero-amount check uses the server's price, not the client-side total.
  if (order.activated === true || (!url && toNumber(order.price) <= 0.01)) return { kind: 'activated', orderId: order.order_id };
  if (!url) return { kind: 'none' };
  if (CRYPTO_URI.test(url)) {
    const scheme = (url.match(CRYPTO_URI)?.[1] ?? '').toLowerCase();
    const [address, query = ''] = url.replace(CRYPTO_URI, '').split('?');
    if (!ADDRESS_RE.test(address)) return { kind: 'none' };
    const fromUri = parseFloat(new URLSearchParams(query).get('amount') ?? '');
    const amount = order.payment_amount ?? (Number.isFinite(fromUri) ? fromUri : null);
    const cur = order.payment_currency
      || currency
      || (scheme === 'ethereum' || scheme === 'eth' ? 'ETH' : scheme === 'tron' ? 'TRX' : scheme === 'solana' ? 'SOL' : 'BTC');
    return {
      kind: 'crypto',
      payment: { orderId: order.order_id, scheme, address, currency: cur, amount, usd: toNumber(order.payment_amount_usd ?? order.price) },
    };
  }
  if (/^https?:\/\//i.test(url)) return { kind: 'redirect', url };
  return { kind: 'none' };
}

// ------------------------------------------------------------ session storage

const LAST_ORDER = 'pg_last_order';
const CRYPTO_KEY = (orderId: number | string) => `pg_crypto_${orderId}`;

export function rememberOrder(id: number) {
  try { sessionStorage.setItem(LAST_ORDER, String(id)); } catch { /* ignore */ }
  clearClaim();
  // The dashboard must show the new order (and, once paid, the subscription) without a reload.
  invalidate(ACCOUNT_KEYS.orders, ACCOUNT_KEYS.subs, orderKey(id));
}
export function lastOrder(): string | null { try { return sessionStorage.getItem(LAST_ORDER); } catch { return null; } }

/** Written only by the checkout, so a refresh of /payment/crypto keeps working. */
export function storeCryptoPayment(p: CryptoPayment) {
  try { sessionStorage.setItem(CRYPTO_KEY(p.orderId), JSON.stringify(p)); } catch { /* navigation state still works */ }
}

function isCryptoPayment(v: unknown): v is CryptoPayment {
  if (!v || typeof v !== 'object') return false;
  const p = v as Record<string, unknown>;
  return typeof p.orderId === 'number' && typeof p.address === 'string' && ADDRESS_RE.test(p.address)
    && typeof p.scheme === 'string' && CRYPTO_URI.test(`${p.scheme}:`) && typeof p.currency === 'string'
    && (p.amount === null || typeof p.amount === 'number') && typeof p.usd === 'number';
}

/** Navigation state first, then sessionStorage — and only for the order in the URL. */
export function loadCryptoPayment(orderId: string | null, navState: unknown): CryptoPayment | null {
  if (!orderId || !/^\d+$/.test(orderId)) return null;
  const fromState = (navState as { crypto?: unknown } | null)?.crypto;
  if (isCryptoPayment(fromState) && String(fromState.orderId) === orderId) return fromState;
  try {
    const raw = sessionStorage.getItem(CRYPTO_KEY(orderId));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (isCryptoPayment(parsed) && String(parsed.orderId) === orderId) return parsed;
  } catch { /* fall through */ }
  return null;
}

/** Wallet deep link rebuilt from validated parts (never taken from the URL). */
export function cryptoUri(p: CryptoPayment): string {
  return `${p.scheme}:${p.address}${p.amount !== null ? `?amount=${p.amount}` : ''}`;
}
