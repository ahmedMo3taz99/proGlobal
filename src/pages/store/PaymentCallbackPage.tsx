import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { findPackage, useCatalog } from '../../lib/catalog';
import { lastOrder } from '../../lib/checkout';
import { localized, money, toNumber } from '../../lib/format';
import type { OrderStatus } from '../../lib/types';
import StatusEmblem, { type EmblemState } from '../../components/store/StatusEmblem';
import { Alert, Button, Card, FadeIn, PageShell, PasswordField } from '../../components/store/ui';

const POLL_MS = 3000;
const MAX_WAIT_S = 180;

const SUCCESS = new Set(['completed', 'success', 'paid']);
const FAILURE = new Set(['failed', 'cancelled', 'canceled', 'error', 'expired', 'declined', 'insufficient_amount']);

function classify(s: string | null | undefined): EmblemState {
  const v = (s ?? '').toLowerCase();
  if (SUCCESS.has(v)) return 'success';
  if (FAILURE.has(v)) return 'failure';
  return 'pending';
}

export default function PaymentCallbackPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { isSignedIn, signIn } = useAuth();
  const catalog = useCatalog();

  const urlStatus = params.get('status') || params.get('payment');
  const orderId = params.get('order_id') || lastOrder();
  const resetToken = params.get('reset_token');
  const isGuest = params.get('guest') === 'true';

  const [order, setOrder] = useState<OrderStatus | null>(null);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [round, setRound] = useState(0); // bump to restart polling after a timeout
  const invoiceAsked = useRef(false);

  // The order's own status wins over the URL (gateways may redirect before the webhook lands).
  const status = order?.payment_status ?? urlStatus ?? (orderId ? 'pending' : 'error');
  const state = classify(status);
  const timedOut = state === 'pending' && (elapsed >= MAX_WAIT_S || !orderId);
  // Polling only stops on a status read from the API, never on the URL alone.
  const stateRef = useRef<EmblemState>('pending');
  stateRef.current = classify(order?.payment_status ?? 'pending');

  const fetchStatus = useCallback(async () => {
    if (!orderId) return;
    try {
      const o = await api.orderStatus(orderId);
      setOrder(o);
      setLookupFailed(false);
    } catch (err) {
      if (err instanceof ApiError && err.kind === 'not_found') setLookupFailed(true);
    }
  }, [orderId]);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Poll every 3 s while pending, for at most 3 minutes per round.
  useEffect(() => {
    if (!orderId) return;
    void fetchStatus();
    setElapsed(0);
    const started = Date.now();
    const id = window.setInterval(() => {
      const secs = Math.floor((Date.now() - started) / 1000);
      setElapsed(secs);
      if (secs >= MAX_WAIT_S || stateRef.current !== 'pending') { window.clearInterval(id); return; }
      void fetchStatus();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [orderId, fetchStatus, round]);

  useEffect(() => {
    if (state === 'success' && orderId && !invoiceAsked.current) {
      invoiceAsked.current = true;
      api.ensureInvoiceEmail(orderId).catch(() => { /* the webhook may already have sent it */ });
    }
  }, [state, orderId]);

  const pkgId = order?.package?.id;
  const hit = pkgId && catalog.status === 'ready' ? findPackage(catalog.bots, pkgId) : null;
  const itemName = hit
    ? `${lang === 'ar' ? hit.bot.product.nameAr : hit.bot.product.nameEn} — ${hit.plan.key ? t(`pricing.${hit.plan.key}`) : ''}`
    : localized(order?.package?.name, lang) || localized(order?.package?.category?.name, lang);
  const accent = hit?.bot.product.accentColor ?? '#9333EA';

  const title = state === 'success' ? t('payment.success_title')
    : state === 'failure' ? (status === 'insufficient_amount' ? t('payment.insufficient_title') : t('payment.failed_title'))
    : timedOut ? t('payment.slow_title') : t('payment.pending_title');
  const body = state === 'success' ? t('payment.success_body')
    : state === 'failure' ? (status === 'insufficient_amount' ? t('payment.insufficient_body') : t('payment.failed_body'))
    : timedOut ? t('payment.slow_body') : t('payment.pending_body');

  const paid = order?.paid_amount ?? toNumber(params.get('paid_amount'));
  const required = order?.required_amount ?? toNumber(params.get('required_amount'));

  return (
    <PageShell width="max-w-2xl">
      <FadeIn>
        <Card className="relative overflow-hidden p-7 sm:p-12 text-center">
          <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${state === 'success' ? '#22C55E' : state === 'failure' ? '#FF4D6D' : '#00E5FF'}, transparent)` }} aria-hidden="true" />
          <StatusEmblem state={state} />

          <div role="status" aria-live="polite">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#F0F0FF] mt-8 mb-3 tracking-tight rtl:tracking-normal">{title}</h1>
            <p className="font-body text-sm text-[#F0F0FF]/55 leading-relaxed max-w-md mx-auto">{body}</p>
          </div>

          {state === 'pending' && !timedOut && orderId && (
            <div className="max-w-xs mx-auto mt-7">
              <div className="h-1 rounded-full bg-[#1A1A2E] overflow-hidden">
                <div className="h-full bg-[#00E5FF] transition-[width] duration-1000 ease-linear" style={{ width: `${Math.min(100, (elapsed / MAX_WAIT_S) * 100)}%` }} />
              </div>
              <p className="font-mono text-[10px] text-[#F0F0FF]/35 mt-2">{t('payment.checking')}</p>
            </div>
          )}

          {order && (
            <dl className="mt-9 text-start rounded-2xl border border-[#1A1A2E] bg-[#030303]/60 divide-y divide-[#1A1A2E] font-body text-sm">
              <div className="flex justify-between gap-4 px-5 py-3"><dt className="text-[#F0F0FF]/45">{t('payment.order')}</dt><dd className="font-mono text-xs text-[#F0F0FF]/85 break-all" dir="ltr">{order.order_number}</dd></div>
              {itemName && <div className="flex justify-between gap-4 px-5 py-3"><dt className="text-[#F0F0FF]/45">{t('payment.item')}</dt><dd className="text-[#F0F0FF]/85 text-end" style={{ color: hit ? accent : undefined }}>{itemName}</dd></div>}
              <div className="flex justify-between gap-4 px-5 py-3"><dt className="text-[#F0F0FF]/45">{t('payment.amount')}</dt><dd className="text-[#F0F0FF] font-semibold" dir="ltr">{money(order.price)}</dd></div>
              {status === 'insufficient_amount' && required > 0 && (
                <div className="flex justify-between gap-4 px-5 py-3"><dt className="text-[#F0F0FF]/45">{t('payment.paid_vs_required')}</dt><dd className="text-[#FF4D6D]" dir="ltr">{paid ? money(paid) : '—'} / {money(required)}</dd></div>
              )}
            </dl>
          )}

          {lookupFailed && <div className="mt-6 text-start"><Alert tone="info">{t('payment.lookup_failed')}</Alert></div>}

          {state === 'success' && isGuest && resetToken && !isSignedIn && <GuestPassword token={resetToken} onDone={tok => signIn({ token: tok })} />}

          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-9">
            {state === 'success' && (
              isSignedIn
                ? <Button onClick={() => navigate('/account')}>{t('payment.go_account')}</Button>
                : !resetToken && <Button onClick={() => navigate('/login?next=/account')}>{t('payment.sign_in_to_view')}</Button>
            )}
            {state === 'failure' && (
              <Button onClick={() => navigate(pkgId ? `/checkout/${pkgId}` : '/bots')}>{t('payment.try_again')}</Button>
            )}
            {timedOut && <Button onClick={() => setRound(r => r + 1)}>{t('payment.check_again')}</Button>}
            <Button variant="ghost" onClick={() => navigate('/bots')}>{t('payment.back_to_bots')}</Button>
          </div>
        </Card>
      </FadeIn>
      {state !== 'success' && (
        <p className="font-body text-xs text-[#F0F0FF]/35 text-center mt-6 leading-relaxed">
          {t('payment.help')} <Link to="/account" className="text-[#C084FC] hover:text-[#F0F0FF]">{t('nav.account')}</Link>
        </p>
      )}
    </PageShell>
  );
}

/** Guests who paid by card get a reset_token back: let them set a password right here. */
function GuestPassword({ token, onDone }: { token: string; onDone: (jwt: string) => void }) {
  const { t } = useTranslation();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'signed_in' | 'saved' | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) { setError(t('auth.err_password_len')); return; }
    setBusy(true);
    setError('');
    try {
      const res = await api.setPassword(token, password);
      if (res?.token) { onDone(res.token); setDone('signed_in'); }
      else setDone('saved');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="mt-8 text-start">
        <Alert tone="success">
          {done === 'signed_in' ? t('payment.password_saved') : <>{t('payment.password_saved_login')} <Link to="/login?next=/account" className="text-[#C084FC] font-semibold">{t('auth.sign_in')}</Link></>}
        </Alert>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-9 text-start rounded-2xl border border-[#9333EA]/30 bg-[#9333EA]/[0.05] p-5 sm:p-6">
      <h2 className="font-display font-bold text-lg text-[#F0F0FF] mb-1">{t('payment.guest_title')}</h2>
      <p className="font-body text-xs text-[#F0F0FF]/50 mb-5 leading-relaxed">{t('payment.guest_body')}</p>
      <PasswordField label={t('auth.new_password')} autoComplete="new-password" value={password}
        onChange={e => setPassword(e.target.value)} error={error || undefined} hint={t('auth.password_hint')} disabled={busy} />
      <Button type="submit" loading={busy} className="w-full mt-4">{t('auth.save_password')}</Button>
    </form>
  );
}
