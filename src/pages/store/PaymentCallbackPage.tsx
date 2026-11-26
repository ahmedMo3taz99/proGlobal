import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { findPackage, useCatalog } from '../../lib/catalog';
import { lastOrder } from '../../lib/checkout';
import { localized, money } from '../../lib/format';
import { isFailed, isPaid } from '../../lib/store';
import type { OrderStatus } from '../../lib/types';
import StatusEmblem from '../../components/store/StatusEmblem';
import { Alert, Button, Card, FadeIn, PageShell, PasswordField } from '../../components/store/ui';

const POLL_MS = 3000;
const MAX_WAIT_S = 180;

/**
 * checking    – no answer from the API yet
 * pending     – API says pending, still polling
 * slow        – still pending after 3 minutes
 * success / failure – from the API's payment_status only
 * unconfirmed – the order could not be looked up (never treated as success)
 */
type View = 'checking' | 'pending' | 'slow' | 'success' | 'failure' | 'unconfirmed';

export default function PaymentCallbackPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { isSignedIn, signIn } = useAuth();
  const catalog = useCatalog();

  // The URL's `status` is ignored on purpose: only the API decides.
  const orderId = params.get('order_id') || lastOrder();
  // Keep the guest reset token in memory only, then drop it (and the email) from the address bar.
  const [resetToken] = useState(() => params.get('reset_token'));
  const [isGuest] = useState(() => params.get('guest') === 'true');
  useEffect(() => {
    if (!params.has('reset_token') && !params.has('email') && !params.has('guest')) return;
    const clean = new URLSearchParams(params);
    ['reset_token', 'email', 'guest'].forEach(k => clean.delete(k));
    setParams(clean, { replace: true });
  }, [params, setParams]);

  const [order, setOrder] = useState<OrderStatus | null>(null);
  const [lookupFailed, setLookupFailed] = useState(false);
  const [lookupMessage, setLookupMessage] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [round, setRound] = useState(0); // bump to restart polling
  const invoiceAsked = useRef(false);

  const status = order?.payment_status ?? null;
  const view: View = !orderId ? 'unconfirmed'
    : order ? (isPaid(status) ? 'success' : isFailed(status) ? 'failure' : elapsed >= MAX_WAIT_S ? 'slow' : 'pending')
    : lookupFailed ? 'unconfirmed' : 'checking';
  const settledRef = useRef(false);
  settledRef.current = view === 'success' || view === 'failure';

  const fetchStatus = useCallback(async () => {
    if (!orderId) return;
    try {
      const o = await api.orderStatus(orderId);
      setOrder(o);
      setLookupFailed(false);
    } catch (err) {
      setLookupFailed(true);
      setLookupMessage(err instanceof ApiError && err.kind === 'not_open' ? err.message : '');
    }
  }, [orderId]);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Poll every 3 s until the API settles the order, for at most 3 minutes per round.
  useEffect(() => {
    if (!orderId) return;
    void fetchStatus();
    setElapsed(0);
    const started = Date.now();
    const id = window.setInterval(() => {
      const secs = Math.floor((Date.now() - started) / 1000);
      setElapsed(secs);
      if (secs >= MAX_WAIT_S || settledRef.current) { window.clearInterval(id); return; }
      void fetchStatus();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [orderId, fetchStatus, round]);

  useEffect(() => {
    if (view === 'success' && orderId && !invoiceAsked.current) {
      invoiceAsked.current = true;
      api.ensureInvoiceEmail(orderId).catch(() => { /* the webhook may already have sent it */ });
    }
  }, [view, orderId]);

  const pkgId = order?.package?.id;
  const hit = pkgId && catalog.status === 'ready' ? findPackage(catalog.bots, pkgId) : null;
  const itemName = hit
    ? `${lang === 'ar' ? hit.bot.product.nameAr : hit.bot.product.nameEn} — ${hit.plan.key ? t(`pricing.${hit.plan.key}`) : ''}`
    : localized(order?.package?.name, lang) || localized(order?.package?.category?.name, lang);
  const accent = hit?.bot.product.accentColor ?? '#9333EA';
  const underpaid = String(status).toLowerCase() === 'insufficient_amount';

  const copy: Record<View, [string, string]> = {
    checking: [t('payment.checking_title'), t('payment.checking_body')],
    pending: [t('payment.pending_title'), t('payment.pending_body')],
    slow: [t('payment.slow_title'), t('payment.slow_body')],
    success: [t('payment.success_title'), t('payment.success_body')],
    failure: underpaid ? [t('payment.insufficient_title'), t('payment.insufficient_body')] : [t('payment.failed_title'), t('payment.failed_body')],
    unconfirmed: [t('payment.unconfirmed_title'), lookupMessage || t('payment.unconfirmed_body')],
  };
  const [title, body] = copy[view];
  const emblem = view === 'success' ? 'success' : view === 'failure' ? 'failure' : view === 'unconfirmed' || view === 'slow' ? 'unknown' : 'pending';
  const line = emblem === 'success' ? '#22C55E' : emblem === 'failure' ? '#FF4D6D' : emblem === 'unknown' ? '#F5C542' : '#00E5FF';

  return (
    <PageShell width="max-w-2xl">
      <FadeIn>
        <Card className="relative overflow-hidden p-7 sm:p-12 text-center">
          <div className="absolute inset-x-0 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${line}, transparent)` }} aria-hidden="true" />
          <StatusEmblem state={emblem} />

          <div role="status" aria-live="polite">
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#F0F0FF] mt-8 mb-3 tracking-tight rtl:tracking-normal">{title}</h1>
            <p className="font-body text-sm text-[#F0F0FF]/55 leading-relaxed max-w-md mx-auto">{body}</p>
          </div>

          {(view === 'pending' || view === 'checking') && (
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
              {underpaid && (order.required_amount ?? 0) > 0 && (
                <div className="flex justify-between gap-4 px-5 py-3"><dt className="text-[#F0F0FF]/45">{t('payment.paid_vs_required')}</dt><dd className="text-[#FF4D6D]" dir="ltr">{order.paid_amount ? money(order.paid_amount) : '—'} / {money(order.required_amount)}</dd></div>
              )}
            </dl>
          )}

          {/* Only for an order the API has confirmed as paid. */}
          {view === 'success' && isGuest && resetToken && !isSignedIn && <GuestPassword token={resetToken} onDone={tok => signIn({ token: tok })} />}

          <div className="flex flex-col sm:flex-row gap-3 justify-center mt-9">
            {view === 'success' && (
              isSignedIn
                ? <Button onClick={() => navigate('/account')}>{t('payment.go_account')}</Button>
                : !(isGuest && resetToken) && <Button onClick={() => navigate('/login?next=/account')}>{t('payment.sign_in_to_view')}</Button>
            )}
            {view === 'failure' && (
              <Button onClick={() => navigate(pkgId ? `/checkout/${pkgId}` : '/bots')}>{t('payment.try_again')}</Button>
            )}
            {(view === 'slow' || (view === 'unconfirmed' && orderId)) && <Button onClick={() => setRound(r => r + 1)}>{t('payment.check_again')}</Button>}
            {view === 'unconfirmed' && isSignedIn && <Button variant="ghost" onClick={() => navigate('/account')}>{t('payment.go_account')}</Button>}
            <Button variant="ghost" onClick={() => navigate('/bots')}>{t('payment.back_to_bots')}</Button>
          </div>
        </Card>
      </FadeIn>
      {view !== 'success' && (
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
