import { useId } from 'react';

// Payment-method marks shown at checkout (card networks + crypto coins).
// Card marks are white "acceptance badges" (40×26) like real checkouts; coins are round 24×24 icons.
// Brand paths: Simple Icons (CC0) — Visa, Apple Pay, American Express, Bitcoin, Ethereum, Solana.
// The markup is static (no user input), so rendering it as HTML is safe.
// Keep in sync with the copy in the API's resources/views/checkout/show.blade.php.

const VISA = '<svg viewBox="0 0 40 26" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="26" rx="4.5" fill="#fff"/><svg x="5" y="7" width="30" height="12" viewBox="0 8.1 24 7.9"><path fill="#1A1F71" d="M9.112 8.262L5.97 15.758H3.92L2.374 9.775c-.094-.368-.175-.503-.461-.658C1.447 8.864.677 8.627 0 8.479l.046-.217h3.3a.904.904 0 01.894.764l.817 4.338 2.018-5.102zm8.033 5.049c.008-1.979-2.736-2.088-2.717-2.972.006-.269.262-.555.822-.628a3.66 3.66 0 011.913.336l.34-1.59a5.207 5.207 0 00-1.814-.333c-1.917 0-3.266 1.02-3.278 2.479-.012 1.079.963 1.68 1.698 2.04.756.367 1.01.603 1.006.931-.005.504-.602.725-1.16.734-.975.015-1.54-.263-1.992-.473l-.351 1.642c.453.208 1.289.39 2.156.398 2.037 0 3.37-1.006 3.377-2.564m5.061 2.447H24l-1.565-7.496h-1.656a.883.883 0 00-.826.55l-2.909 6.946h2.036l.405-1.12h2.488zm-2.163-2.656l1.02-2.815.588 2.815zm-8.16-4.84l-1.603 7.496H8.34l1.605-7.496z"/></svg></svg>';

const MASTERCARD = '<svg viewBox="0 0 40 26" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="26" rx="4.5" fill="#fff"/><circle cx="16.2" cy="13" r="7.4" fill="#EB001B"/><circle cx="23.8" cy="13" r="7.4" fill="#F79E1B"/><path fill="#FF5F00" d="M20 6.63a7.4 7.4 0 0 1 0 12.74 7.4 7.4 0 0 1 0-12.74z"/></svg>';

const APPLE_PAY = '<svg viewBox="0 0 40 26" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="26" rx="4.5" fill="#fff"/><svg x="1.6" y="1.4" width="36.8" height="23.2" viewBox="0 4.3 24 15.4"><path fill="#000" d="M2.15 4.318a42.16 42.16 0 0 0-.454.003c-.15.005-.303.013-.452.04a1.44 1.44 0 0 0-1.06.772c-.07.138-.114.278-.14.43-.028.148-.037.3-.04.45A10.2 10.2 0 0 0 0 6.222v11.557c0 .07.002.138.003.207.004.15.013.303.04.452.027.15.072.291.142.429a1.436 1.436 0 0 0 .63.63c.138.07.278.115.43.142.148.027.3.036.45.04l.208.003h20.194l.207-.003c.15-.004.303-.013.452-.04.15-.027.291-.071.428-.141a1.432 1.432 0 0 0 .631-.631c.07-.138.115-.278.141-.43.027-.148.036-.3.04-.45.002-.07.003-.138.003-.208l.001-.246V6.221c0-.07-.002-.138-.004-.207a2.995 2.995 0 0 0-.04-.452 1.446 1.446 0 0 0-1.2-1.201 3.022 3.022 0 0 0-.452-.04 10.448 10.448 0 0 0-.453-.003zm0 .512h19.942c.066 0 .131.002.197.003.115.004.25.01.375.032.109.02.2.05.287.094a.927.927 0 0 1 .407.407.997.997 0 0 1 .094.288c.022.123.028.258.031.374.002.065.003.13.003.197v11.552c0 .065 0 .13-.003.196-.003.115-.009.25-.032.375a.927.927 0 0 1-.5.693 1.002 1.002 0 0 1-.286.094 2.598 2.598 0 0 1-.373.032l-.2.003H1.906c-.066 0-.133-.002-.196-.003a2.61 2.61 0 0 1-.375-.032c-.109-.02-.2-.05-.288-.094a.918.918 0 0 1-.406-.407 1.006 1.006 0 0 1-.094-.288 2.531 2.531 0 0 1-.032-.373 9.588 9.588 0 0 1-.002-.197V6.224c0-.065 0-.131.002-.197.004-.114.01-.248.032-.375.02-.108.05-.199.094-.287a.925.925 0 0 1 .407-.406 1.03 1.03 0 0 1 .287-.094c.125-.022.26-.029.375-.032.065-.002.131-.002.196-.003zm4.71 3.7c-.3.016-.668.199-.88.456-.191.22-.36.58-.316.918.338.03.675-.169.888-.418.205-.258.345-.603.308-.955zm2.207.42v5.493h.852v-1.877h1.18c1.078 0 1.835-.739 1.835-1.812 0-1.07-.742-1.805-1.808-1.805zm.852.719h.982c.739 0 1.161.396 1.161 1.089 0 .692-.422 1.092-1.164 1.092h-.979zm-3.154.3c-.45.01-.83.28-1.05.28-.235 0-.593-.264-.981-.257a1.446 1.446 0 0 0-1.23.747c-.527.908-.139 2.255.374 2.995.249.366.549.769.944.754.373-.014.52-.242.973-.242.454 0 .586.242.98.235.41-.007.667-.366.915-.733.286-.417.403-.82.41-.841-.007-.008-.79-.308-.797-1.209-.008-.754.615-1.113.644-1.135-.352-.52-.9-.578-1.09-.593a1.123 1.123 0 0 0-.092-.002zm8.204.397c-.99 0-1.606.533-1.652 1.256h.777c.072-.358.369-.586.845-.586.502 0 .803.266.803.711v.309l-1.097.064c-.951.054-1.488.484-1.488 1.184 0 .72.548 1.207 1.332 1.207.526 0 1.032-.281 1.264-.727h.019v.659h.788v-2.76c0-.803-.62-1.317-1.591-1.317zm1.94.072l1.446 4.009c0 .003-.073.24-.073.247-.125.41-.33.571-.711.571-.069 0-.206 0-.267-.015v.666c.06.011.267.019.335.019.83 0 1.226-.312 1.568-1.283l1.5-4.214h-.868l-1.012 3.259h-.015l-1.013-3.26zm-1.167 2.189v.316c0 .521-.45.917-1.024.917-.442 0-.731-.228-.731-.579 0-.342.278-.56.769-.593z"/></svg></svg>';

const MADA = '<svg viewBox="0 0 40 26" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="26" rx="4.5" fill="#fff"/><path fill="#84B740" d="M6 5h28v2.2H6z"/><path fill="#259BD6" d="M6 8.4h28v2.2H6z"/><text x="20" y="21" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="9.5" font-weight="700" fill="#1d2b3a">mada</text></svg>';

const AMEX = '<svg viewBox="0 0 40 26" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="26" rx="4.5" fill="#2E77BC"/><text x="20" y="16.4" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="8.6" font-weight="700" fill="#fff" letter-spacing=".3">AMEX</text></svg>';

const TABBY = '<svg viewBox="0 0 40 26" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="26" rx="4.5" fill="#3CFFB4"/><text x="20" y="17" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="11" font-weight="800" letter-spacing="-0.4" fill="#292929">tabby</text></svg>';

const PAYPAL = '<svg viewBox="0 0 40 26" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="26" rx="4.5" fill="#fff"/><text x="20" y="16.6" text-anchor="middle" font-family="Verdana,Arial,Helvetica,sans-serif" font-size="9.2" font-weight="700" font-style="italic" letter-spacing="-0.3"><tspan fill="#003087">Pay</tspan><tspan fill="#009CDE">Pal</tspan></text></svg>';

const SAMSUNG_PAY = '<svg viewBox="0 0 40 26" xmlns="http://www.w3.org/2000/svg"><rect width="40" height="26" rx="4.5" fill="#1428A0"/><text x="20" y="11" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="5.2" font-weight="700" letter-spacing="0.9" fill="#fff">SAMSUNG</text><text x="20" y="20.2" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-size="8.4" font-weight="700" fill="#fff">Pay</text></svg>';

const USDT = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" fill="#26A17B"/><path fill="#fff" d="M13.2 10.4V9h3.6V6.6H7.2V9h3.6v1.4c-2.9.13-5.1.7-5.1 1.4s2.2 1.27 5.1 1.4v4.6h2.4v-4.6c2.9-.13 5.1-.7 5.1-1.4s-2.2-1.27-5.1-1.4zm0 2.27v-.01c-.07 0-.42.03-1.19.03-.62 0-1.06-.02-1.21-.03-2.36-.1-4.12-.52-4.12-1.01s1.76-.9 4.12-1v1.6c.15.01.6.04 1.22.04.74 0 1.12-.03 1.18-.04v-1.6c2.36.1 4.11.52 4.11 1s-1.75.91-4.11 1.02z"/></svg>';

const USDC = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" fill="#2775CA"/><path fill="none" stroke="#fff" stroke-width="1.3" d="M8.6 5.3a7.4 7.4 0 0 0 0 13.4M15.4 5.3a7.4 7.4 0 0 1 0 13.4"/><path fill="#fff" d="M14.3 13.6c0-1.2-.73-1.62-2.2-1.8-1.05-.14-1.26-.42-1.26-.9s.35-.8 1.05-.8c.63 0 .98.21 1.15.74a.27.27 0 0 0 .25.18h.56a.24.24 0 0 0 .24-.25v-.03a1.76 1.76 0 0 0-1.58-1.45v-.84a.29.29 0 0 0-.28-.28h-.53a.29.29 0 0 0-.28.28v.8c-1.06.14-1.72.84-1.72 1.72 0 1.15.7 1.6 2.17 1.77.98.18 1.3.39 1.3.94s-.49.94-1.16.94c-.9 0-1.22-.38-1.33-.9a.26.26 0 0 0-.25-.21h-.6a.24.24 0 0 0-.25.25v.03c.14.88.7 1.51 1.86 1.68v.84a.29.29 0 0 0 .28.28h.53a.29.29 0 0 0 .28-.28v-.84c1.05-.17 1.76-.9 1.76-1.86z"/></svg>';

const BTC = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="11.6" fill="#fff"/><path fill="#F7931A" d="M23.638 14.904c-1.602 6.43-8.113 10.34-14.542 8.736C2.67 22.05-1.244 15.525.362 9.105 1.962 2.67 8.475-1.243 14.9.358c6.43 1.605 10.342 8.115 8.738 14.548v-.002zm-6.35-4.613c.24-1.59-.974-2.45-2.64-3.03l.54-2.153-1.315-.33-.525 2.107c-.345-.087-.705-.167-1.064-.25l.526-2.127-1.32-.33-.54 2.165c-.285-.067-.565-.132-.84-.2l-1.815-.45-.35 1.407s.975.225.955.236c.535.136.63.486.615.766l-1.477 5.92c-.075.166-.24.406-.614.314.015.02-.96-.24-.96-.24l-.66 1.51 1.71.426.93.242-.54 2.19 1.32.327.54-2.17c.36.1.705.19 1.05.273l-.51 2.154 1.32.33.545-2.19c2.24.427 3.93.257 4.64-1.774.57-1.637-.03-2.58-1.217-3.196.854-.193 1.5-.76 1.68-1.93h.01zm-3.01 4.22c-.404 1.64-3.157.75-4.05.53l.72-2.9c.896.23 3.757.67 3.33 2.37zm.41-4.24c-.37 1.49-2.662.735-3.405.55l.654-2.64c.744.18 3.137.524 2.75 2.084v.006z"/></svg>';

const ETH = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" fill="#627EEA"/><svg x="5" y="4" width="14" height="16" viewBox="4.5 0 15 24"><path fill="#fff" d="M11.944 17.97L4.58 13.62 11.943 24l7.37-10.38-7.372 4.35h.003zM12.056 0L4.69 12.223l7.365 4.354 7.365-4.35L12.056 0z"/></svg></svg>';

const TRX = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="12" fill="#EF0027"/><path fill="none" stroke="#fff" stroke-width="1.2" stroke-linejoin="round" d="M5.6 6.4l12.6 2.4-6.4 9.2zM5.6 6.4l6.6 4.9 6-2.5M12.2 11.3L11.8 18"/></svg>';

const SOL = '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="pg-sol" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9945FF"/><stop offset="1" stop-color="#14F195"/></linearGradient></defs><circle cx="12" cy="12" r="12" fill="#0b0b12"/><svg x="5.5" y="5.5" width="13" height="13" viewBox="0 0 24 24"><path fill="url(#pg-sol)" d="m23.8764 18.0313-3.962 4.1393a.9201.9201 0 0 1-.306.2106.9407.9407 0 0 1-.367.0742H.4599a.4689.4689 0 0 1-.2522-.0733.4513.4513 0 0 1-.1696-.1962.4375.4375 0 0 1-.0314-.2545.4438.4438 0 0 1 .117-.2298l3.9649-4.1393a.92.92 0 0 1 .3052-.2102.9407.9407 0 0 1 .3658-.0746H23.54a.4692.4692 0 0 1 .2523.0734.4531.4531 0 0 1 .1697.196.438.438 0 0 1 .0313.2547.4442.4442 0 0 1-.1169.2297zm-3.962-8.3355a.9202.9202 0 0 0-.306-.2106.941.941 0 0 0-.367-.0742H.4599a.4687.4687 0 0 0-.2522.0734.4513.4513 0 0 0-.1696.1961.4376.4376 0 0 0-.0314.2546.444.444 0 0 0 .117.2297l3.9649 4.1394a.9204.9204 0 0 0 .3052.2102c.1154.049.24.0744.3658.0746H23.54a.469.469 0 0 0 .2523-.0734.453.453 0 0 0 .1697-.1961.4382.4382 0 0 0 .0313-.2546.4444.4444 0 0 0-.1169-.2297zM.46 6.7225h18.7815a.9411.9411 0 0 0 .367-.0742.9202.9202 0 0 0 .306-.2106l3.962-4.1394a.4442.4442 0 0 0 .117-.2297.4378.4378 0 0 0-.0314-.2546.453.453 0 0 0-.1697-.196.469.469 0 0 0-.2523-.0734H4.7596a.941.941 0 0 0-.3658.0745.9203.9203 0 0 0-.3052.2102L.1246 5.9687a.4438.4438 0 0 0-.1169.2295.4375.4375 0 0 0 .0312.2544.4512.4512 0 0 0 .1692.196.4689.4689 0 0 0 .2518.0739z"/></svg></svg>';

export type CardBrand = 'visa' | 'mastercard' | 'applepay' | 'mada' | 'amex' | 'samsungpay' | 'tabby' | 'paypal';
export type CoinCode = 'USDT' | 'USDC' | 'BTC' | 'ETH' | 'TRX' | 'SOL';

const CARDS: Record<CardBrand, { svg: string; label: string }> = {
  visa: { svg: VISA, label: 'Visa' },
  mastercard: { svg: MASTERCARD, label: 'Mastercard' },
  applepay: { svg: APPLE_PAY, label: 'Apple Pay' },
  mada: { svg: MADA, label: 'mada' },
  amex: { svg: AMEX, label: 'American Express' },
  samsungpay: { svg: SAMSUNG_PAY, label: 'Samsung Pay' },
  tabby: { svg: TABBY, label: 'tabby' },
  paypal: { svg: PAYPAL, label: 'PayPal' },
};

const COINS: Record<CoinCode, { svg: string; label: string }> = {
  USDT: { svg: USDT, label: 'Tether (USDT)' },
  USDC: { svg: USDC, label: 'USD Coin (USDC)' },
  BTC: { svg: BTC, label: 'Bitcoin' },
  ETH: { svg: ETH, label: 'Ethereum' },
  TRX: { svg: TRX, label: 'Tron' },
  SOL: { svg: SOL, label: 'Solana' },
};

export const CARD_BRANDS: CardBrand[] = ['visa', 'mastercard', 'applepay'];
/** Keeps only the brand ids we have a mark for (API may send more); defaults to the classic trio. */
export function cardBrandsFor(brands?: string[]): CardBrand[] {
  const list = Array.isArray(brands) ? brands : CARD_BRANDS;
  return list.filter((b): b is CardBrand => own(CARDS, b));
}

export const COIN_BRANDS: CoinCode[] = ['USDT', 'USDC', 'BTC', 'ETH'];

/** White acceptance badge for a card network (40×26 ratio). */
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

export function CardBadge({ brand, className = 'h-[22px]' }: { brand: CardBrand; className?: string }) {
  if (!own(CARDS, brand)) return null;
  const b = CARDS[brand];
  return (
    <span role="img" aria-label={b.label} title={b.label}
      className={`inline-block aspect-[40/26] rounded-[4px] shadow-[0_1px_2px_rgba(0,0,0,0.35)] ring-1 ring-black/10 [&>svg]:block [&>svg]:w-full [&>svg]:h-full ${className}`}
      dangerouslySetInnerHTML={{ __html: b.svg }} />
  );
}

/** Round coin icon. Unknown codes render nothing. */
export function CoinIcon({ code, className = 'h-5 w-5' }: { code: string; className?: string }) {
  // Gradient ids must be unique per instance (several SOL icons can share a page).
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (!own(COINS, code)) return null;
  const c = COINS[code as CoinCode];
  const svg = c.svg.includes('pg-sol') ? c.svg.split('pg-sol').join(`pg-sol-${uid}`) : c.svg;
  return (
    <span role="img" aria-label={c.label} title={c.label}
      className={`inline-block shrink-0 rounded-full [&>svg]:block [&>svg]:w-full [&>svg]:h-full ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }} />
  );
}

/** A row of overlapping coins, like wallets show supported assets. */
export function CoinStack({ codes = COIN_BRANDS, size = 'h-[22px] w-[22px]' }: { codes?: CoinCode[]; size?: string }) {
  return (
    <span className="inline-flex items-center" dir="ltr">
      {codes.map((c, i) => (
        <span key={c} className={`${i ? '-ms-1.5' : ''} rounded-full ring-2 ring-card`}>
          <CoinIcon code={c} className={size} />
        </span>
      ))}
    </span>
  );
}
