import { useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { CRYPTO_CURRENCIES, cryptoUri, loadCryptoPayment } from '../../lib/checkout';
import { ltr, money } from '../../lib/format';
import { encodeQr } from '../../lib/qr';
import { isPaid } from '../../lib/store';
import { Button, Card, Eyebrow, FadeIn, PageShell } from '../../components/store/ui';

const POLL_MS = 5000;

function CopyRow({ label, value, large = false }: { label: string; value: string; large?: boolean }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { /* clipboard blocked: the value is selectable */ }
  };
  return (
    <div className="rounded-2xl border border-[#1A1A2E] bg-[#030303]/70 p-4">
      <p className="font-body text-[10px] text-[#F0F0FF]/40 uppercase tracking-wider rtl:tracking-normal mb-2">{label}</p>
      <div className="flex items-center gap-3" dir="ltr">
        <p className={`flex-1 min-w-0 break-all select-all text-[#F0F0FF] font-mono ${large ? 'font-bold text-xl' : 'text-xs sm:text-sm'}`}>{value}</p>
        <button type="button" onClick={copy} aria-label={`${t('crypto.copy')} ${label}`}
          className={`shrink-0 rounded-lg border px-3 py-1.5 font-body text-[11px] font-semibold transition-colors cursor-pointer ${copied ? 'border-[#22C55E]/50 text-[#22C55E]' : 'border-[#1A1A2E] text-[#F0F0FF]/60 hover:border-[#00E5FF]/40 hover:text-[#00E5FF]'}`}>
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
    <div className="mx-auto w-48 sm:w-52 rounded-2xl bg-white p-1.5 shadow-[0_0_40px_rgba(0,229,255,0.15)]">
      <svg viewBox={`0 0 ${n + q * 2} ${n + q * 2}`} role="img" aria-label={label} shapeRendering="crispEdges" className="block w-full h-auto">
        <path d={d} fill="#030303" />
      </svg>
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

  useEffect(() => { window.scrollTo(0, 0); }, []);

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

  if (!payment) return <Navigate to={isSignedIn ? '/account' : '/bots'} replace />;

  const uri = cryptoUri(payment);
  const curLabel = meta ? `${meta.label} (${meta.net})` : payment.currency;

  return (
    <PageShell width="max-w-2xl">
      <FadeIn>
        <Eyebrow color="#00E5FF">{t('crypto.eyebrow')}</Eyebrow>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#F0F0FF] tracking-[-0.03em] rtl:tracking-normal leading-tight mb-3">{t('crypto.title')}</h1>
        <p className="font-body text-sm text-[#F0F0FF]/50 leading-relaxed mb-8">
          {t('crypto.sub', { currency: ltr(curLabel) })}
        </p>

        <Card className="p-5 sm:p-7 flex flex-col gap-4 relative overflow-hidden">
          <div className="absolute -top-20 -end-20 w-56 h-56 rounded-full bg-[radial-gradient(circle,rgba(0,229,255,0.10)_0%,transparent_70%)] pointer-events-none" aria-hidden="true" />
          <div className="relative flex items-center justify-between gap-3">
            <div>
              <p className="font-body text-[10px] text-[#F0F0FF]/40 uppercase tracking-wider rtl:tracking-normal">{t('crypto.network')}</p>
              <p className="font-display font-bold text-lg text-[#00E5FF]" dir="ltr">{meta ? `${meta.label} · ${meta.net}` : payment.currency}</p>
            </div>
            {payment.usd > 0 && (
              <div className="text-end">
                <p className="font-body text-[10px] text-[#F0F0FF]/40 uppercase tracking-wider rtl:tracking-normal">{t('crypto.order_total')}</p>
                <p className="font-display font-bold text-lg text-[#F0F0FF]" dir="ltr">{money(payment.usd)}</p>
              </div>
            )}
          </div>

          <div className="relative py-2">
            <QrCode value={uri} label={t('crypto.qr_label', { currency: curLabel })} />
            <p className="font-body text-[11px] text-[#F0F0FF]/40 text-center mt-3">{t('crypto.scan')}</p>
          </div>

          {payment.amount !== null && <CopyRow label={t('crypto.amount', { currency: meta?.label ?? payment.currency })} value={String(payment.amount)} large />}
          <CopyRow label={t('crypto.address')} value={payment.address} />

          <ul className="relative flex flex-col gap-2 font-body text-xs text-[#F0F0FF]/55 leading-relaxed list-none">
            <li className="flex gap-2"><span className="text-[#F5C542]">!</span>{t('crypto.warn_network', { net: meta?.net ?? payment.currency })}</li>
            <li className="flex gap-2"><span className="text-[#F5C542]">!</span>{t('crypto.warn_amount')}</li>
          </ul>

          <div className="flex items-center gap-3 rounded-xl border border-[#00E5FF]/20 bg-[#00E5FF]/[0.04] px-4 py-3" role="status">
            <span className="relative flex w-2.5 h-2.5 shrink-0">
              <span className="absolute inset-0 rounded-full bg-[#00E5FF] opacity-60 animate-ping" />
              <span className="relative w-2.5 h-2.5 rounded-full bg-[#00E5FF]" />
            </span>
            <span className="font-body text-xs text-[#F0F0FF]/65">{t('crypto.watching')}</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <a href={uri} className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00E5FF]/40 text-[#00E5FF] font-body font-bold text-sm px-6 py-3.5 hover:bg-[#00E5FF]/10 transition-colors sm:flex-1">
              {t('crypto.open_wallet')}
            </a>
            <Button className="sm:flex-1" onClick={() => navigate(`/payment/callback?order_id=${payment.orderId}`)}>
              {t('crypto.i_paid')}
            </Button>
          </div>
        </Card>
      </FadeIn>
    </PageShell>
  );
}
