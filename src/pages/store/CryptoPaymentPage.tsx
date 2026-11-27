import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { cryptoUri, loadCryptoPayment } from '../../lib/checkout';
import { lookupCurrency, networkLabel, orderPackage } from '../../lib/cryptoNetworks';
import { ltr, money } from '../../lib/format';
import { encodeQr } from '../../lib/qr';
import { isFailed, isPaid } from '../../lib/store';
import { CoinIcon } from '../../components/store/PaymentMarks';
import { FlowStepper } from '../../components/store/CryptoFlow';
import { loadDraft } from '../../lib/cryptoDraft';
import { Button, Card, Eyebrow, FadeIn, PageShell, PageTitle } from '../../components/store/ui';
import { PillButton } from '../../components/ui';

const POLL_MS = 5000;
/** Statuses (or a part-paid order) that mean the transfer is seen but not final yet. */
const CONFIRMING = new Set(['confirming', 'processing', 'detected', 'unconfirmed', 'in_progress']);
/** Less than the order total arrived: the customer tops up to the same address (not a failure). */
const UNDERPAID = new Set(['insufficient_amount', 'partially_paid', 'underpaid']);

type Phase = 'waiting' | 'confirming' | 'underpaid' | 'done' | 'failed';

function phaseOf(status: unknown, paid: unknown): Phase {
  const s = String(status ?? '').toLowerCase();
  if (isPaid(s)) return 'done';
  if (UNDERPAID.has(s)) return 'underpaid';
  if (isFailed(s)) return 'failed';
  if (CONFIRMING.has(s) || (typeof paid === 'number' && paid > 0)) return 'confirming';
  return 'waiting';
}

function CheckIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

/** Copy pill with inline "Copied" feedback (announced politely). */
function CopyButton({ value, label, className = '' }: { value: string; label: string; className?: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setCopied(true); return; }
    catch { /* Clipboard API blocked (in-app browsers, permissions): try the legacy path. */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) setCopied(true);
    } catch { /* the value stays selectable */ }
  };
  return (
    <button type="button" onClick={copy} aria-label={label}
      className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border px-3.5 min-h-[40px] text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/70 ${
        copied ? 'border-success/50 bg-success/10 text-success' : 'border-primary/60 bg-primary/10 text-ink hover:bg-primary/25'} ${className}`}>
      {copied ? <CheckIcon className="h-3.5 w-3.5" /> : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="12" height="12" rx="2.5" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
        </svg>
      )}
      <span aria-live="polite">{copied ? t('crypto.copied') : t('crypto.copy')}</span>
    </button>
  );
}

/**
 * QR on a white tile (scanners need the contrast). With a known coin the symbol is
 * encoded at error-correction level H (~30% recovery) and the coin sits in a cleared
 * centre of at most 20% of the width (4% of the area); otherwise plain level M, no logo.
 */
function QrCode({ value, label, coin }: { value: string; label: string; coin?: string }) {
  const matrix = useMemo(() => encodeQr(value, coin ? 'H' : 'M'), [value, coin]);
  if (!matrix) return null;
  const n = matrix.length;
  const q = 4; // quiet zone: the 4 modules the standard asks for
  const size = n + q * 2;
  let hole = coin ? Math.floor(n * 0.2) : 0;
  if (hole && hole % 2 !== n % 2) hole -= 1; // keep it centred on the module grid, never larger
  if (hole && hole % 2 !== n % 2) hole += 1; // keep it centred on the module grid
  const h0 = (n - hole) / 2;
  const inHole = (x: number, y: number) => hole > 0 && x >= h0 && x < h0 + hole && y >= h0 && y < h0 + hole;
  let d = '';
  matrix.forEach((row, y) => row.forEach((dark, x) => { if (dark && !inHole(x, y)) d += `M${x + q} ${y + q}h1v1h-1z`; }));
  const holePct = (hole / size) * 100;
  return (
    <div className="relative mx-auto w-full max-w-[240px]">
      <div aria-hidden="true" className="absolute -inset-6 rounded-full bg-primary/25 blur-3xl" />
      <div className="relative rounded-[18px] bg-white p-2 ring-1 ring-lavender/50 shadow-[0_24px_60px_-24px_rgba(165,124,251,0.7)]">
        <div className="relative">
          <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges" className="block w-full h-auto">
            <path d={d} fill="#050309" />
          </svg>
          {hole > 0 && coin && (
            <span aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full bg-white"
              style={{ width: `${holePct}%`, height: `${holePct}%` }}>
              <CoinIcon code={coin} className="h-[84%] w-[84%]" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

/** Live status: Waiting (pulsing) → Detected / confirming → Completed. */
function StatusTracker({ phase, checkedAt, underpaidText }: { phase: Phase; checkedAt: number | null; underpaidText: string }) {
  const { t } = useTranslation();
  const now = useNow(1000);
  const ago = checkedAt ? Math.max(0, Math.round((now - checkedAt) / 1000)) : null;
  const under = phase === 'underpaid';
  const rows: { key: 'waiting' | 'confirming' | 'done'; title: string; desc: string }[] = [
    { key: 'waiting', title: t('cpay.st_waiting'), desc: t('cpay.st_waiting_d') },
    under
      ? { key: 'confirming', title: t('cpay.st_underpaid'), desc: underpaidText }
      : { key: 'confirming', title: t('cpay.st_confirming'), desc: t('cpay.st_confirming_d') },
    { key: 'done', title: t('cpay.st_done'), desc: t('cpay.st_done_d') },
  ];
  const order = ['waiting', 'confirming', 'done'];
  const idx = phase === 'failed' ? 0 : under ? 1 : order.indexOf(phase);
  const live = phase === 'failed' ? t('cpay.st_failed') : under ? `${rows[1].title}. ${underpaidText}` : rows[idx].title;

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-5">
        <h2 className="text-sm font-medium text-ink">{t('cpay.status_title')}</h2>
        <span className="text-[11px] text-muted tabular-nums">
          {ago === null ? t('cpay.auto_check') : t('cpay.last_checked', { count: ago })}
        </span>
      </div>
      <p className="sr-only" role="status" aria-live="polite">{live}</p>
      <ol className="list-none flex flex-col">
        {rows.map((r, i) => {
          const done = phase !== 'failed' && i < idx;
          const active = phase !== 'failed' && i === idx;
          const failedHere = phase === 'failed' && i === 0;
          return (
            <li key={r.key} className="relative flex gap-3.5 pb-5 last:pb-0">
              {i < rows.length - 1 && (
                <span aria-hidden="true" className={`absolute start-[11px] top-7 bottom-1 w-px ${done ? 'bg-primary/70' : 'bg-white/10'}`} />
              )}
              <span aria-hidden="true" className="relative mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center">
                {active && r.key !== 'done' && <span className={`absolute inset-0 rounded-full animate-ping motion-reduce:animate-none ${under ? 'bg-warn/40' : 'bg-lavender/40'}`} />}
                <span className={`relative flex h-6 w-6 items-center justify-center rounded-full border transition-colors duration-500 ${
                  failedHere ? 'border-danger bg-danger/15 text-danger'
                    : done || (active && r.key === 'done') ? 'border-success bg-success text-bg'
                      : active && under ? 'border-warn bg-warn/20 text-warn'
                        : active ? 'border-lavender bg-primary/30' : 'border-white/15 bg-surface'}`}>
                  {failedHere || (active && under) ? <span className="text-[11px] font-semibold">!</span>
                    : done || (active && r.key === 'done') ? <CheckIcon className="h-3 w-3" />
                      : active ? <span className="h-2 w-2 rounded-full bg-lavender" /> : null}
                </span>
              </span>
              <div className="min-w-0">
                <p className={`text-sm ${failedHere ? 'text-danger font-medium' : active && under ? 'text-warn font-medium' : active ? 'text-ink font-medium' : done ? 'text-ink/80' : 'text-muted'}`}>
                  {failedHere ? t('cpay.st_failed') : r.title}
                </p>
                {(active || failedHere) && <p className="mt-0.5 text-xs text-muted leading-relaxed">{failedHere ? t('cpay.st_failed_d') : r.desc}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/**
 * Deposit screen for Arrows (crypto) orders, laid out like an exchange deposit page.
 * Details come from the checkout via router state / sessionStorage for the order in
 * the URL — never from query parameters, so a crafted link cannot show someone else's wallet.
 */
export default function CryptoPaymentPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { isSignedIn } = useAuth();
  const orderId = params.get('order_id');
  const payment = useMemo(() => loadCryptoPayment(orderId, location.state), [orderId, location.state]);
  const meta = payment ? lookupCurrency(payment.currency) : null;

  const [phase, setPhase] = useState<Phase>('waiting');
  const [checkedAt, setCheckedAt] = useState<number | null>(null);
  const [packageId, setPackageId] = useState<number | null>(() => (orderId ? orderPackage(orderId) : null));
  const [fullAddress, setFullAddress] = useState(true);
  const [amounts, setAmounts] = useState<{ paid: number | null; required: number | null }>({ paid: null, required: null });
  // Once anything has arrived, never offer a different coin/network (that would be a second order).
  const [touched, setTouched] = useState(false);

  // Watch the order; jump to the success screen as soon as the API confirms.
  useEffect(() => {
    if (!payment) return;
    let alive = true;
    let id = 0;
    const tick = async () => {
      try {
        const o = await api.orderStatus(payment.orderId);
        if (!alive) return;
        setCheckedAt(Date.now());
        if (o.package?.id) setPackageId(o.package.id);
        const next = phaseOf(o.payment_status, o.paid_amount);
        setPhase(next);
        if (next !== 'waiting') setTouched(true);
        setAmounts({
          paid: typeof o.paid_amount === 'number' ? o.paid_amount : null,
          required: typeof o.required_amount === 'number' ? o.required_amount : null,
        });
        if (isPaid(o.payment_status)) {
          window.clearInterval(id);
          // Let "Completed" register for a moment, then the usual hand-off to the callback screen.
          window.setTimeout(() => { if (alive) navigate(`/payment/callback?order_id=${payment.orderId}`, { replace: true }); }, 1200);
        }
      } catch { /* keep watching */ }
    };
    id = window.setInterval(tick, POLL_MS);
    return () => { alive = false; window.clearInterval(id); };
  }, [payment, navigate]);

  if (!payment) return <Navigate to={isSignedIn ? '/dashboard' : '/bots'} replace />;

  // Tokens (USDT/USDC on TRON, Ethereum, Solana): a chain URI with ?amount= would make many
  // wallets prefill a transfer of the chain's native coin, so the QR holds the bare address
  // (as exchange deposit QRs do) and there is no wallet deep link. Native coins keep the URI.
  const isToken = meta ? meta.coin.coin !== meta.network.icon : /^(USDT|USDC)/i.test(payment.currency);
  const uri = cryptoUri(payment);
  const qrValue = isToken ? payment.address : uri;
  const coin = meta?.coin.coin ?? payment.currency.toUpperCase();
  const netName = meta ? networkLabel(meta.network) : payment.currency;
  const amountText = payment.amount !== null ? String(payment.amount) : null;
  const addr = payment.address;
  const shortAddr = addr.length > 16 ? `${addr.slice(0, 8)}…${addr.slice(-8)}` : addr;
  const callback = `/payment/callback?order_id=${payment.orderId}`;
  // Back to the coin page while a checkout draft for this package still exists;
  // otherwise to the checkout with crypto preselected (the draft is used up by the order).
  const changeTo = packageId ? (loadDraft(packageId) ? `/checkout/${packageId}/crypto` : `/checkout/${packageId}`) : null;
  // Only while nothing has arrived: after that a new coin/network means a second order.
  const canChange = phase === 'waiting' && !touched && !!changeTo;
  // required_amount is the order price in USD, but paid_amount comes from the provider in the
  // coin's own units — only comparable for USD stablecoins. Other coins get the generic text.
  const stable = /^(USDT|USDC)(_|$)/.test(payment.currency);
  const remaining = stable && amounts.required !== null && amounts.paid !== null ? Math.max(0, amounts.required - amounts.paid) : null;
  const underpaidText = stable && amounts.paid !== null && amounts.paid > 0 && remaining !== null && remaining > 0
    ? t('cpay.underpaid_body', { paid: ltr(money(amounts.paid)), remaining: ltr(money(remaining)), coin, network: netName })
    : t('cpay.underpaid_body_generic', { coin, network: netName });

  return (
    <PageShell width="max-w-5xl">
      <FadeIn>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 mb-8">
          <div>
            <Eyebrow>{t('crypto.eyebrow')}</Eyebrow>
            <PageTitle>{t('crypto.title')}</PageTitle>
          </div>
          <p className="text-xs text-muted" dir="ltr">#{payment.orderId}</p>
        </div>
        <div className="mb-8 sm:mb-10 max-w-2xl mx-auto"><FlowStepper current={phase === 'waiting' || phase === 'failed' || phase === 'underpaid' ? 3 : phase === 'confirming' ? 4 : 5} /></div>
      </FadeIn>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5 lg:gap-6 items-start">
        {/* ---------------- Deposit card */}
        <FadeIn delay={0.06}>
          <Card className="p-4 sm:p-7">
            {/* Coin + network header */}
            <div className="flex items-center justify-between gap-3 pb-5 border-b border-line">
              <div className="flex items-center gap-3 min-w-0">
                <span className="relative inline-flex shrink-0">
                  <CoinIcon code={coin} className="h-10 w-10" />
                  {meta && meta.network.icon !== coin && (
                    <span className="absolute -bottom-1 -end-1 rounded-full ring-[3px] ring-card"><CoinIcon code={meta.network.icon} className="h-4 w-4" /></span>
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-base font-medium text-ink leading-tight" dir="ltr">{coin}{meta && <span className="ms-1.5 text-sm font-normal text-muted">{meta.coin.name}</span>}</p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-lavender">
                    <span className="text-muted">{t('crypto.network')}:</span> <span dir="ltr">{netName}</span>
                  </p>
                </div>
              </div>
              {payment.usd > 0 && (
                <div className="text-end shrink-0">
                  <p className="text-[11px] text-muted">{t('crypto.order_total')}</p>
                  <p className="mt-0.5 text-lg font-medium text-ink" dir="ltr">{money(payment.usd)}</p>
                </div>
              )}
            </div>

            {/* Send exactly */}
            {amountText && (
              <div className="mt-5 rounded-2xl border border-primary/40 bg-gradient-to-b from-primary/[0.14] to-transparent p-4 sm:p-5">
                <p className="text-xs text-muted">{t('cpay.send_exactly')}</p>
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  <p className="min-w-0 break-all font-mono text-2xl sm:text-3xl font-medium text-ink tracking-tight" dir="ltr">
                    {amountText} <span className="text-lavender text-lg sm:text-xl">{coin}</span>
                  </p>
                  <CopyButton value={amountText} label={t('cpay.copy_amount')} />
                </div>
                <p className="mt-2 text-[11px] text-muted leading-relaxed">{t('cpay.fee_note')}</p>
              </div>
            )}

            {phase === 'underpaid' && (
              <div role="alert" className="mt-4 rounded-2xl border border-warn/50 bg-warn/[0.12] px-4 py-3.5">
                <p className="text-sm font-medium text-warn">{t('cpay.st_underpaid')}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink/90">{underpaidText}</p>
              </div>
            )}

            {/* Warning */}
            <div role="note" className="mt-4 flex items-start gap-3 rounded-2xl border border-warn/35 bg-warn/[0.08] px-4 py-3.5">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-warn" aria-hidden="true">
                <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" />
              </svg>
              <p className="text-sm leading-relaxed text-ink/90">
                {t('cpay.warn_pre')} <strong className="font-semibold text-warn" dir="ltr">{coin}</strong> {t('cpay.warn_mid')} <strong className="font-semibold text-warn" dir="ltr">{netName}</strong> {t('cpay.warn_post')}
              </p>
            </div>

            {/* QR + address */}
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-[220px_minmax(0,1fr)] gap-6 sm:gap-7 items-center">
              <div>
                <QrCode value={qrValue} coin={meta ? coin : undefined} label={t('crypto.qr_label', { currency: `${coin} (${netName})` })} />
                <p className="text-[11px] text-muted text-center mt-4">{t('crypto.scan')}</p>
              </div>

              <div className="min-w-0 flex flex-col gap-4">
                <div className="rounded-2xl border border-white/10 bg-surface p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <p className="text-xs text-muted">{t('crypto.address')}</p>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-ink/80" dir="ltr">
                      {meta && <CoinIcon code={meta.network.icon} className="h-3 w-3" />}{netName}
                    </span>
                  </div>
                  <p className={`font-mono text-sm sm:text-[15px] leading-relaxed text-ink ${fullAddress ? 'break-all select-all' : 'truncate'}`} dir="ltr" title={addr}>
                    {fullAddress ? addr : shortAddr}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button type="button" onClick={() => setFullAddress(v => !v)} aria-pressed={!fullAddress}
                      className="rounded-full px-2 py-1 -ms-2 text-xs text-lavender hover:text-ink transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                      {fullAddress ? t('cpay.show_short') : t('cpay.show_full')}
                    </button>
                    <CopyButton value={addr} label={t('cpay.copy_address')} />
                  </div>
                </div>

                {!isToken && <PillButton href={uri} variant="outline" size="md" className="w-full">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /><path d="M21 9h-6a3 3 0 0 0 0 6h6z" />
                  </svg>
                  {t('crypto.open_wallet')}
                </PillButton>}
              </div>
            </div>

            {/* Notes */}
            <ul className="mt-6 pt-5 border-t border-line flex flex-col gap-2.5 text-xs text-muted leading-relaxed list-none">
              <li className="flex gap-2.5">
                <span aria-hidden="true" className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-lavender" />
                {t('cpay.note_amount')}
              </li>
              {meta && (
                <li className="flex gap-2.5">
                  <span aria-hidden="true" className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-lavender" />
                  <span>{t('cpay.note_time', { network: netName })} <bdi className="text-ink/85">{t(`cpay.eta.${meta.network.eta}`)}</bdi></span>
                </li>
              )}
            </ul>
          </Card>
        </FadeIn>

        {/* ---------------- Status + actions */}
        <FadeIn delay={0.12} className="flex flex-col gap-4 lg:sticky lg:top-28">
          <StatusTracker phase={phase} checkedAt={checkedAt} underpaidText={underpaidText} />
          <div className="flex flex-col gap-2.5">
            {phase === 'failed' ? (
              <PillButton to={callback} variant="light" size="lg" className="w-full">{t('cpay.see_details')}</PillButton>
            ) : (
              <Button variant="light" size="lg" className="w-full" disabled={phase === 'done'} onClick={() => navigate(callback)}>
                {t('crypto.i_paid')}
              </Button>
            )}
            {canChange && changeTo ? (
              <Link to={changeTo} state={{ coin: meta?.coin.coin, method: 'arrows' }}
                className="pg-btn pg-btn--ghost pg-btn--md w-full">
                {t('cpay.change')}
              </Link>
            ) : null}
          </div>
          <p className="text-[11px] text-muted/80 leading-relaxed text-center px-2">{t('cpay.keep_open')}</p>
        </FadeIn>
      </div>
    </PageShell>
  );
}
