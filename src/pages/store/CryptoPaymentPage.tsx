import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { CRYPTO_CURRENCIES, cryptoUri, loadCryptoPayment } from '../../lib/checkout';
import { ltr, money } from '../../lib/format';
import { encodeQr } from '../../lib/qr';
import { isPaid } from '../../lib/store';
import { Button, Card, Eyebrow, FadeIn, PageShell, PageTitle } from '../../components/store/ui';
import { PillButton } from '../../components/ui';

const POLL_MS = 5000;

function CopyRow({ label, value, large = false }: { label: string; value: string; large?: boolean }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { /* clipboard blocked: the value is selectable */ }
  };
  return (
    <div className="rounded-2xl border border-white/10 bg-surface p-4">
      <p className="text-xs text-muted mb-2">{label}</p>
      <div className="flex items-center gap-3" dir="ltr">
        <p className={`flex-1 min-w-0 break-all select-all text-ink font-mono ${large ? 'font-medium text-2xl' : 'text-xs sm:text-sm'}`}>{value}</p>
        <button type="button" onClick={copy} aria-label={`${t('crypto.copy')} ${label}`}
          className={`pg-btn pg-btn--sm shrink-0 ${copied ? 'border border-success/50 text-success' : 'pg-btn--outline'}`}>
          {copied ? t('crypto.copied') : t('crypto.copy')}
        </button>
      </div>
    </div>
  );
}

/** QR of the wallet URI, drawn as one SVG path on a white tile (scanners need the contrast). */
function QrCode({ value, label }: { value: string; label: string }) {
  const matrix = useMemo(() => encodeQr(value), [value]);
  if (!matrix) return null;
  const n = matrix.length;
  const q = 4; // quiet zone
  let d = '';
  matrix.forEach((row, y) => row.forEach((dark, x) => { if (dark) d += `M${x + q} ${y + q}h1v1h-1z`; }));
  return (
    <div className="relative mx-auto w-48 sm:w-52">
      <div aria-hidden="true" className="absolute -inset-8 rounded-full bg-primary/30 blur-3xl" />
      <div className="relative rounded-2xl bg-white p-1.5 ring-1 ring-lavender/50 shadow-[0_20px_60px_-20px_rgba(165,124,251,0.6)]">
        <svg viewBox={`0 0 ${n + q * 2} ${n + q * 2}`} role="img" aria-label={label} shapeRendering="crispEdges" className="block w-full h-auto">
          <path d={d} fill="#050309" />
        </svg>
      </div>
    </div>
  );
}

/**
 * Wallet transfer screen for Arrows (crypto) orders. Details come from the
 * checkout via router state / sessionStorage for the order in the URL — never
 * from query parameters, so a crafted link cannot show someone else's wallet.
 */
export default function CryptoPaymentPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { isSignedIn } = useAuth();
  const orderId = params.get('order_id');
  const payment = useMemo(() => loadCryptoPayment(orderId, location.state), [orderId, location.state]);
  const meta = payment ? CRYPTO_CURRENCIES.find(c => c.code === payment.currency.toUpperCase()) : undefined;


  // Watch the order; jump to the success screen as soon as the API confirms.
  useEffect(() => {
    if (!payment) return;
    let alive = true;
    const tick = async () => {
      try {
        const o = await api.orderStatus(payment.orderId);
        if (alive && isPaid(o.payment_status)) navigate(`/payment/callback?order_id=${payment.orderId}`, { replace: true });
      } catch { /* keep watching */ }
    };
    const id = window.setInterval(tick, POLL_MS);
    return () => { alive = false; window.clearInterval(id); };
  }, [payment, navigate]);

  if (!payment) return <Navigate to={isSignedIn ? '/dashboard' : '/bots'} replace />;

  const uri = cryptoUri(payment);
  const curLabel = meta ? `${meta.label} (${meta.net})` : payment.currency;

  return (
    <PageShell width="max-w-2xl">
      <FadeIn>
        <Eyebrow>{t('crypto.eyebrow')}</Eyebrow>
        <PageTitle className="mb-4">{t('crypto.title')}</PageTitle>
        <p className="text-sm sm:text-base text-muted leading-relaxed mb-10">
          {t('crypto.sub', { currency: ltr(curLabel) })}
        </p>
      </FadeIn>

      <FadeIn delay={0.08}>
        <Card className="p-5 sm:p-8 flex flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted">{t('crypto.network')}</p>
              <p className="mt-1 text-lg font-medium text-ink" dir="ltr">{meta ? `${meta.label} · ${meta.net}` : payment.currency}</p>
            </div>
            {payment.usd > 0 && (
              <div className="text-end">
                <p className="text-xs text-muted">{t('crypto.order_total')}</p>
                <p className="mt-1 text-2xl font-medium text-lavender" dir="ltr">{money(payment.usd)}</p>
              </div>
            )}
          </div>

          <div className="py-4">
            <QrCode value={uri} label={t('crypto.qr_label', { currency: curLabel })} />
            <p className="text-xs text-muted text-center mt-5">{t('crypto.scan')}</p>
          </div>

          {payment.amount !== null && <CopyRow label={t('crypto.amount', { currency: meta?.label ?? payment.currency })} value={String(payment.amount)} large />}
          <CopyRow label={t('crypto.address')} value={payment.address} />

          <ul className="flex flex-col gap-2 text-xs text-muted leading-relaxed list-none">
            {[t('crypto.warn_network', { net: meta?.net ?? payment.currency }), t('crypto.warn_amount')].map(w => (
              <li key={w} className="flex gap-2.5">
                <span aria-hidden="true" className="mt-px w-4 h-4 shrink-0 rounded-full border border-lavender/50 text-lavender text-[10px] leading-[14px] text-center font-medium">!</span>
                {w}
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-3 rounded-2xl border border-lavender/25 bg-lavender/[0.06] px-4 py-3" role="status">
            <span className="relative flex w-2.5 h-2.5 shrink-0" aria-hidden="true">
              <span className="absolute inset-0 rounded-full bg-lavender opacity-60 animate-ping" />
              <span className="relative w-2.5 h-2.5 rounded-full bg-lavender" />
            </span>
            <span className="text-xs text-ink/80">{t('crypto.watching')}</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <PillButton href={uri} variant="outline" size="lg" className="sm:flex-1">{t('crypto.open_wallet')}</PillButton>
            <Button variant="light" size="lg" className="sm:flex-1" onClick={() => navigate(`/payment/callback?order_id=${payment.orderId}`)}>
              {t('crypto.i_paid')}
            </Button>
          </div>
        </Card>
      </FadeIn>
    </PageShell>
  );
}
