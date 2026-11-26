import type { CreatedOrder } from './types';

export const CRYPTO_CURRENCIES: { code: string; label: string; net: string }[] = [
  { code: 'USDT_TRC20', label: 'USDT', net: 'TRC20' },
  { code: 'USDT_ERC20', label: 'USDT', net: 'ERC20' },
  { code: 'USDT_SOL', label: 'USDT', net: 'Solana' },
  { code: 'USDC_ERC20', label: 'USDC', net: 'ERC20' },
  { code: 'USDC_SOL', label: 'USDC', net: 'Solana' },
  { code: 'BTC', label: 'BTC', net: 'Bitcoin' },
  { code: 'ETH', label: 'ETH', net: 'Ethereum' },
  { code: 'TRX', label: 'TRX', net: 'Tron' },
  { code: 'SOL', label: 'SOL', net: 'Solana' },
];

const CRYPTO_URI = /^(bitcoin|ethereum|eth|tron|solana):/i;

export type OrderNext =
  | { kind: 'activated'; orderId: number }
  | { kind: 'crypto'; params: URLSearchParams }
  | { kind: 'redirect'; url: string }
  | { kind: 'none' };

/**
 * What to do with a createPackageOrder response — same rules as the
 * Pro Traders website (PaymentPage.tsx): activated/zero-amount orders go
 * straight to the callback, crypto URIs (bitcoin:/ethereum:/tron:/solana:)
 * open the in-site wallet screen, anything else is a hosted payment page.
 */
export function nextStepFor(order: CreatedOrder, finalPrice: number, currency: string): OrderNext {
  const url = (order.payment_url || order.redirect_url || '').trim();
  if (order.activated === true || (!url && finalPrice <= 0.01)) return { kind: 'activated', orderId: order.order_id };
  if (!url) return { kind: 'none' };
  if (CRYPTO_URI.test(url)) {
    const scheme = url.match(CRYPTO_URI)?.[1].toLowerCase() ?? '';
    const [address, query = ''] = url.replace(CRYPTO_URI, '').split('?');
    const fromUri = parseFloat(new URLSearchParams(query).get('amount') ?? '');
    const amount = order.payment_amount ?? (Number.isFinite(fromUri) ? fromUri : undefined);
    const cur = order.payment_currency
      || currency
      || (scheme === 'ethereum' || scheme === 'eth' ? 'ETH' : scheme === 'tron' ? 'TRX' : scheme === 'solana' ? 'SOL' : 'BTC');
    const params = new URLSearchParams({ address, currency: cur, order_id: String(order.order_id), uri: url });
    if (amount !== undefined) params.set('amount', String(amount));
    params.set('usd', String(order.payment_amount_usd ?? finalPrice));
    return { kind: 'crypto', params };
  }
  if (/^https?:\/\//i.test(url)) return { kind: 'redirect', url };
  return { kind: 'none' };
}

const LAST_ORDER = 'pg_last_order';
export function rememberOrder(id: number) { try { sessionStorage.setItem(LAST_ORDER, String(id)); } catch { /* ignore */ } }
export function lastOrder(): string | null { try { return sessionStorage.getItem(LAST_ORDER); } catch { return null; } }
