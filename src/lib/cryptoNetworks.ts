// Coin → network catalogue for the crypto checkout (presentation only).
// Every network maps 1:1 to a currency code in CRYPTO_CURRENCIES (lib/checkout.ts),
// which is what the API receives — nothing here changes the payment contract.
import { CRYPTO_CURRENCIES } from './checkout';
import type { CoinCode } from '../components/store/PaymentMarks';

/** Relative network fee, as exchanges show it. Never an exact amount. */
export type FeeLevel = 'low' | 'medium' | 'high';
/** Typical arrival after the transfer is broadcast (i18n key under cpay.eta.*). */
export type EtaKey = 'sol' | 'tron' | 'eth' | 'btc';

export interface NetworkDef {
  /** Currency code sent to the API (e.g. USDT_TRC20). */
  code: string;
  /** Chain name ("TRON") and token standard ("TRC20") when there is one. */
  chain: string;
  standard?: string;
  /** Coin icon used as the network mark. */
  icon: CoinCode;
  eta: EtaKey;
  fee: FeeLevel;
  recommended?: boolean;
}

export interface CoinDef {
  coin: CoinCode;
  name: string;
  networks: NetworkDef[];
}

const TRON = { chain: 'TRON', icon: 'TRX', eta: 'tron', fee: 'low' } as const;
const ETHEREUM = { chain: 'Ethereum', icon: 'ETH', eta: 'eth' } as const;
const SOLANA = { chain: 'Solana', icon: 'SOL', eta: 'sol', fee: 'low' } as const;

const ALL: CoinDef[] = [
  { coin: 'USDT', name: 'Tether', networks: [
    { code: 'USDT_TRC20', ...TRON, standard: 'TRC20', recommended: true },
    { code: 'USDT_ERC20', ...ETHEREUM, standard: 'ERC20', fee: 'high' },
  ] },
  { coin: 'USDC', name: 'USD Coin', networks: [
    { code: 'USDC_ERC20', ...ETHEREUM, standard: 'ERC20', fee: 'high' },
    { code: 'USDC_SOL', ...SOLANA },
  ] },
  { coin: 'BTC', name: 'Bitcoin', networks: [{ code: 'BTC', chain: 'Bitcoin', icon: 'BTC', eta: 'btc', fee: 'medium' }] },
  { coin: 'ETH', name: 'Ethereum', networks: [{ code: 'ETH', ...ETHEREUM, fee: 'medium' }] },
  { coin: 'TRX', name: 'TRON', networks: [{ code: 'TRX', ...TRON }] },
  { coin: 'SOL', name: 'Solana', networks: [{ code: 'SOL', ...SOLANA }] },
];

/** Only coins whose every network is a currency the API accepts. */
export const COINS = ALL.filter(c => c.networks.every(n => CRYPTO_CURRENCIES.some(k => k.code === n.code)));

/** "TRON (TRC20)" / "Bitcoin". */
export const networkLabel = (n: NetworkDef) => (n.standard ? `${n.chain} (${n.standard})` : n.chain);
/** Short form for chips: "TRC20" / "Solana". */
export const networkShort = (n: NetworkDef) => n.standard ?? n.chain;

/** Coin + network for an API currency code (case-insensitive), if we know it. */
export function lookupCurrency(code: string | null | undefined): { coin: CoinDef; network: NetworkDef } | null {
  const c = String(code ?? '').toUpperCase();
  for (const coin of COINS) {
    const network = coin.networks.find(n => n.code === c);
    if (network) return { coin, network };
  }
  return null;
}

// The package an order was placed for, so "Change coin / network" can return to its checkout.
// Only a number is stored; the crypto payment details themselves stay in lib/checkout.ts.
const PKG_KEY = (orderId: number | string) => `pg_crypto_pkg_${orderId}`;
export function rememberOrderPackage(orderId: number, packageId: number) {
  try { sessionStorage.setItem(PKG_KEY(orderId), String(packageId)); } catch { /* optional */ }
}
export function orderPackage(orderId: number | string): number | null {
  try {
    const v = sessionStorage.getItem(PKG_KEY(orderId));
    return v && /^\d+$/.test(v) ? Number(v) : null;
  } catch { return null; }
}
