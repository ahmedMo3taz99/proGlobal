import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { STORE_ENABLED } from '../../lib/store';
import { claimOffer, isLiveOffer, PRIVATE_PATHS } from '../../lib/offer';
import type { CouponOffer } from '../../lib/types';
import './coupon-offer.css';

// One fetch and at most one popup per full page load (not again on in-app navigation).
let offerPromise: Promise<CouponOffer | null> | null = null;
let shownThisLoad = false;

function fetchOffer(): Promise<CouponOffer | null> {
  if (!offerPromise) {
    offerPromise = api.promotionPopup()
      .then(d => (isLiveOffer(d?.coupon_offer) ? d.coupon_offer : null))
      .catch(() => null);
  }
  return offerPromise;
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function endsLabel(iso: string, ar: boolean): string {
  try {
    const day = new Intl.DateTimeFormat(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dubai' })
      .format(new Date(Date.parse(iso) - 60_000));
    return ar ? `عرض لفترة محدودة · ينتهي ${day} منتصف الليل` : `Limited time offer · Ends ${day} at midnight`;
  } catch {
    return ar ? 'عرض لفترة محدودة' : 'Limited time offer';
  }
}

/**
 * "50% off" promotion popup — a React port of the Pro Traders standalone popup
 * (glass card, envelope, rising ticket, wavy badge, count-up, CTA sheen),
 * recoloured for ProGlobal. Data: GET public/promotion-popup → coupon_offer.
 */
export default function CouponOfferPopup() {
  const { pathname } = useLocation();
  const [offer, setOffer] = useState<CouponOffer | null>(null);

  useEffect(() => {
    if (!STORE_ENABLED || shownThisLoad || PRIVATE_PATHS.test(pathname)) return;
    let alive = true;
    let timer = 0;
    fetchOffer().then(o => {
      if (!alive || !o || shownThisLoad) return;
      timer = window.setTimeout(() => {
        if (PRIVATE_PATHS.test(window.location.pathname)) return;
        shownThisLoad = true;
        setOffer(o);
      }, 900);
    });
    return () => { alive = false; window.clearTimeout(timer); };
  }, [pathname]);

  // Never stay open over checkout/payment/account pages (e.g. after Back/Forward).
  useEffect(() => {
    if (PRIVATE_PATHS.test(pathname)) setOffer(null);
  }, [pathname]);

  if (!offer) return null;
  return createPortal(<OfferCard offer={offer} onClosed={() => setOffer(null)} />, document.body);
}

function OfferCard({ offer, onClosed }: { offer: CouponOffer; onClosed: () => void }) {
  const { i18n } = useTranslation();
  const ar = i18n.language === 'ar';
  const navigate = useNavigate();
  const reduced = reducedMotion();
  const pct = Math.round(Number(offer.value));
  const isPercent = offer.value_type !== 'fixed';
  const code = offer.code.toUpperCase();
  const bonusMonths = Math.floor(Number(offer.bonus_days ?? 0) / 30);

  const [shown, setShown] = useState(reduced ? pct : 0);
  const [closing, setClosing] = useState(false);
  const [copied, setCopied] = useState(false);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const afterClose = useRef<(() => void) | null>(null);

  // "Discount 0% → 50%" roll.
  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    const t = window.setTimeout(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / 900);
        setShown(Math.round(pct * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, 550);
    return () => { window.clearTimeout(t); cancelAnimationFrame(raf); };
  }, [pct, reduced]);

  // Lock scroll, Escape closes, focus the CTA once it has animated in.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    const f = window.setTimeout(() => ctaRef.current?.focus({ preventScroll: true }), reduced ? 0 : 2900);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); window.clearTimeout(f); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function close(after?: () => void) {
    if (closing) return;
    afterClose.current = after ?? null;
    setClosing(true);
    window.setTimeout(() => { onClosed(); afterClose.current?.(); }, reduced ? 0 : 260);
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); window.setTimeout(() => setCopied(false), 1600); } catch { /* blocked */ }
  };

  const claim = () => {
    claimOffer(offer);
    close(() => navigate('/bots'));
  };

  const amount = isPercent ? `${shown}%` : `$${shown}`;

  return (
    <div className={`pgo-backdrop${closing ? ' is-closing' : ''}`} onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="pgo-card" role="dialog" aria-modal="true" aria-labelledby="pgo-title" dir={ar ? 'rtl' : 'ltr'}>
        <span className="pgo-blob pgo-blob-a" aria-hidden="true" />
        <span className="pgo-blob pgo-blob-b" aria-hidden="true" />
        <span className="pgo-blob pgo-blob-c" aria-hidden="true" />

        <button type="button" className="pgo-close" aria-label={ar ? 'إغلاق' : 'Close'} onClick={() => close()}>×</button>

        <p className="pgo-eyebrow pgo-step-1">{ar ? 'عرض حصري من Pro Global' : 'Pro Global Exclusive'}</p>
        <h2 id="pgo-title" className="pgo-title pgo-step-1">
          {ar ? 'خصم ' : 'Discount '}<bdi>{amount}</bdi>
        </h2>

        <div className="pgo-stage">
          <div className="pgo-envelope pgo-step-2">
            <span className="pgo-env-back" />
            <button type="button" className={`pgo-ticket${bonusMonths >= 1 ? ' has-bonus' : ''}`} onClick={copy} title={ar ? 'انسخ الكود' : 'Copy code'}>
              {bonusMonths >= 1 ? (
                <>
                  <span className="pgo-ticket-label">{ar ? 'هدية إضافية' : 'BONUS'}</span>
                  <span className="pgo-ticket-bonus">
                    <bdi dir="ltr">+{bonusMonths}</bdi>
                    <span>{ar ? (bonusMonths === 1 ? 'شهر' : 'أشهر') : (bonusMonths === 1 ? 'Month' : 'Months')}</span>
                    <em>{ar ? 'فري' : 'FREE'}</em>
                  </span>
                </>
              ) : (
                <span className="pgo-ticket-label">{ar ? 'كوبون خاص' : 'SPECIAL COUPON'}</span>
              )}
              <span className="pgo-ticket-code">
                <bdi>{code}</bdi>
                <small aria-live="polite">{copied ? (ar ? 'تم النسخ' : 'Copied') : (ar ? 'نسخ' : 'Copy')}</small>
              </span>
              <span className="pgo-ticket-sub">
                {bonusMonths >= 1
                  ? (ar ? 'مع أي بوت من بوتات Pro Global · لمرة واحدة' : 'With any Pro Global bot · one use')
                  : (ar ? 'على أي بوت من بوتات Pro Global · لمرة واحدة' : 'On any Pro Global bot · one use')}
              </span>
            </button>
            <span className="pgo-glow" />
            <span className="pgo-env-front" />
          </div>

          <div className="pgo-badge pgo-step-4" aria-label={ar ? `خصم ${pct}%` : `${pct}% off`}>
            <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 2l7.5 9.2 11.4-3.4 2.7 11.6 11.6 2.7-3.4 11.4L89 41l-6.4 10 6.4 10-9.2 7.5 3.4 11.4-11.6 2.7-2.7 11.6-11.4-3.4L57.5 98 50 89l-7.5 9-7.6-9.2-11.4 3.4-2.7-11.6-11.6-2.7 3.4-11.4L3.4 61l6.4-10L3.4 41l9.2-7.5-3.4-11.4 11.6-2.7L23.5 7.8l11.4 3.4z" /></svg>
            <span className="pgo-badge-text">
              <b>{isPercent ? `${pct}%` : `$${pct}`}</b>
              <small>{ar ? 'خصم' : 'OFF'}</small>
            </span>
          </div>
        </div>

        <div className="pgo-footer pgo-step-5">
          <button ref={ctaRef} type="button" className="pgo-cta" onClick={claim}>
            <span>{ar ? 'احصل على العرض' : 'Claim My Offer'}</span>
          </button>
          <p className="pgo-note">{endsLabel(offer.ends_at, ar)}</p>
        </div>
      </div>
    </div>
  );
}
