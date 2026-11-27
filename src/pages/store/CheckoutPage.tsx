import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { findPackage, useCatalog } from '../../lib/catalog';
import { nextStepFor, rememberOrder, storeCryptoPayment } from '../../lib/checkout';
import { lookupCurrency, networkShort, rememberOrderPackage } from '../../lib/cryptoNetworks';
import CryptoPicker from '../../components/store/CryptoPicker';
import { CARD_BRANDS, CardBadge, CoinIcon, CoinStack } from '../../components/store/PaymentMarks';
import { ltr, money } from '../../lib/format';
import { claimedCode } from '../../lib/offer';
import type { CouponCheck, PaymentMethodCode } from '../../lib/types';
import { defaultCountry, localDigits } from '../../data/countries';
import BotImage from '../../components/BotImage';
import { Alert, Button, Card, Eyebrow, FadeIn, Field, PageShell, PageTitle, PhoneField, Row, Spinner } from '../../components/store/ui';
import { Arrow, PillButton } from '../../components/ui';
import { EMAIL_RE, phoneDigitsOk } from '../auth/AuthFrame';

type MethodsState = { status: 'loading' } | { status: 'ready'; codes: PaymentMethodCode[] } | { status: 'error' };

/** Numbered form step: big lavender number, title, optional link at the end. */
function Section({ n, title, children, aside }: { n: number; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="relative">
      <div className="flex items-end justify-between gap-3 mb-5 pb-4 border-b border-line">
        <h2 className="flex items-baseline gap-3 text-lg sm:text-xl font-medium text-ink">
          <span className="text-2xl leading-none tabular-nums text-lavender" aria-hidden="true">0{n}</span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export default function CheckoutPage() {
  const { packageId: rawId } = useParams<{ packageId: string }>();
  const packageId = Number(rawId);
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const navigate = useNavigate();
  const location = useLocation();
  const { isSignedIn, user } = useAuth();
  const catalog = useCatalog();

  const [methods, setMethods] = useState<MethodsState>({ status: 'loading' });
  const [method, setMethod] = useState<PaymentMethodCode | null>(null);
  // Coming back from the deposit screen ("Change coin / network") keeps the previous choice.
  const [returnCurrency] = useState(() => {
    const c = (location.state as { currency?: unknown } | null)?.currency;
    return typeof c === 'string' ? lookupCurrency(c)?.network.code ?? null : null;
  });
  const [currency, setCurrency] = useState<string | null>(returnCurrency);

  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<(CouponCheck & { code: string }) | null>(null);
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState(defaultCountry);
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [paying, setPaying] = useState(false);


  useEffect(() => {
    let alive = true;
    api.paymentMethods()
      .then(list => {
        if (!alive) return;
        const codes = (list ?? [])
          .filter(m => m.is_active && (m.code === 'ngenius' || m.code === 'arrows'))
          .map(m => m.code as PaymentMethodCode);
        const rank = (c: PaymentMethodCode) => (c === 'ngenius' ? 0 : 1);
        const uniq = Array.from(new Set(codes)).sort((a, b) => rank(a) - rank(b));
        setMethods({ status: 'ready', codes: uniq });
        setMethod(returnCurrency && uniq.includes('arrows') ? 'arrows' : uniq[0] ?? null);
      })
      .catch(() => { if (alive) setMethods({ status: 'error' }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hit = useMemo(
    () => (catalog.status === 'ready' && Number.isFinite(packageId) ? findPackage(catalog.bots, packageId) : null),
    [catalog, packageId],
  );

  const price = hit?.plan.price ?? 0;
  const discount = coupon ? Math.min(coupon.discount_amount, price) : 0;
  const total = coupon ? Math.max(0, coupon.final_price) : price;

  const applyCoupon = async (override?: string) => {
    const code = (override ?? couponInput).trim().toUpperCase();
    if (!code || couponBusy) return;
    setCouponBusy(true);
    setCouponError('');
    try {
      const res = await api.validateCoupon(code, packageId);
      setCoupon({ ...res, code });
    } catch (err) {
      setCoupon(null);
      setCouponError(err instanceof ApiError ? err.message : t('common.err_generic'));
    } finally {
      setCouponBusy(false);
    }
  };

  // A code claimed from the promotion popup is filled in and checked once; the customer can change it.
  const autoApplied = useRef(false);
  useEffect(() => {
    if (autoApplied.current || !hit) return;
    autoApplied.current = true;
    const code = claimedCode();
    if (!code) return;
    setCouponInput(code);
    void applyCoupon(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hit]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!isSignedIn) {
      if (name.trim().length < 2) e.name = t('auth.err_name');
      if (!phoneDigitsOk(phone)) e.phone = t('auth.err_phone');
      if (email.trim() && !EMAIL_RE.test(email.trim())) e.email = t('auth.err_email');
    }
    if (!method) e.method = t('checkout.err_method');
    if (method === 'arrows' && !currency) e.currency = t('cpay.err_currency');
    return e;
  };

  const pay = async (ev?: FormEvent) => {
    ev?.preventDefault();
    if (paying || !hit || !method) return;
    const e = validate();
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) {
      // Radio groups are not focusable themselves: focus their checked (or first) radio.
      // Wait one frame so the aria-invalid flags from this render are in the DOM.
      requestAnimationFrame(() => {
        const bad = document.querySelector<HTMLElement>('[aria-invalid="true"]');
        const target = bad?.matches('input, select, textarea, button') ? bad : bad?.querySelector<HTMLElement>('input:checked, input');
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      });
      return;
    }
    setPaying(true);
    try {
      const origin = window.location.origin;
      const order = await api.createOrder({
        package_id: packageId,
        payment_method: method,
        coupon_code: coupon?.code ?? null,
        ...(method === 'arrows' && currency ? { currency } : {}),
        // The API keeps only the host and appends /payment/callback itself.
        ...(origin.startsWith('https://') ? { return_url: origin } : {}),
        ...(isSignedIn
          ? (user?.name ? { customer_name: user.name } : {})
          : {
              customer_name: name.trim(),
              // Contract §5: local number + country code with '+'. Phone is required; email is optional.
              customer_phone: localDigits(phone),
              customer_country_code: `+${country.dial}`,
              ...(email.trim() ? { customer_email: email.trim().toLowerCase() } : {}),
            }),
      });
      rememberOrder(order.order_id);
      const step = nextStepFor(order, method === 'arrows' ? currency ?? '' : '');
      if (step.kind === 'activated') navigate(`/payment/callback?status=success&order_id=${step.orderId}`);
      else if (step.kind === 'crypto') {
        // Payment details travel in router state + sessionStorage, never in the URL.
        storeCryptoPayment(step.payment);
        rememberOrderPackage(step.payment.orderId, packageId);
        navigate(`/payment/crypto?order_id=${step.payment.orderId}`, { state: { crypto: step.payment } });
      }
      else if (step.kind === 'redirect') { window.location.assign(step.url); return; }
      else setFormError(t('checkout.err_no_url'));
      setPaying(false);
    } catch (err) {
      setPaying(false);
      if (err instanceof ApiError) {
        if (err.code === 'coupon_invalid') { setCoupon(null); setCouponError(err.message); return; }
        if (err.kind === 'validation') {
          const fe = err.fieldErrors;
          setErrors({ name: fe.customer_name ?? '', email: fe.customer_email ?? '', phone: fe.customer_phone ?? '' });
        }
        setFormError(err.message);
      } else {
        setFormError(t('common.err_generic'));
      }
    }
  };


  // ------------------------------------------------------------ states

  if (catalog.status === 'loading') {
    return (
      <PageShell width="max-w-6xl">
        <div className="flex items-center justify-center gap-3 py-40 text-sm text-muted" role="status">
          <Spinner className="text-lavender" size={20} /> {t('checkout.loading')}
        </div>
      </PageShell>
    );
  }

  if (catalog.status === 'error' || !hit) {
    return (
      <PageShell width="max-w-xl">
        <Card className="pg-rise p-8 sm:p-10 text-center">
          <h1 className="pg-display text-2xl sm:text-3xl text-ink mb-3">
            {catalog.status === 'error' ? t('store.offline_title') : t('checkout.not_found_title')}
          </h1>
          <p className="text-sm text-muted mb-8 leading-relaxed">
            {catalog.status === 'error' ? t('store.offline_body') : t('checkout.not_found_body')}
          </p>
          <PillButton to="/bots" variant="light" arrow>{t('checkout.browse_bots')}</PillButton>
        </Card>
      </PageShell>
    );
  }

  const { bot, plan } = hit;
  const p = bot.product;
  const botName = isAr ? p.nameAr : p.nameEn;
  const planLabel = plan.key ? t(`pricing.${plan.key}`) : t('pricing.months', { count: plan.months ?? 1 });
  const noMethods = methods.status === 'error' || (methods.status === 'ready' && methods.codes.length === 0);

  const methodCard = (code: PaymentMethodCode) => {
    const selected = method === code;
    const card = code === 'ngenius';
    return (
      <label key={code} className={`pg-option relative flex items-start gap-3 p-4 ${selected ? 'is-on' : ''}`}>
        <input type="radio" name="method" value={code} checked={selected} onChange={() => setMethod(code)} className="sr-only"
          aria-label={card ? t('checkout.card') : t('checkout.crypto')} />
        <span aria-hidden="true"
          className={`mt-0.5 w-[18px] h-[18px] rounded-full border shrink-0 flex items-center justify-center transition-colors ${selected ? 'border-lavender bg-primary' : 'border-white/25'}`}>
          {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center gap-3">
            <span aria-hidden="true"
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${selected ? 'border-lavender/50 bg-primary/20 text-lavender' : 'border-white/10 bg-white/[0.04] text-muted'}`}>
              {card ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 9.5h19M6.5 15h4" /></svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="9" cy="9" r="5.5" /><path d="M14.6 9.6a5.5 5.5 0 1 1-5 5" /><path d="M9 6.8v4.4M7.6 8h2.2a1 1 0 0 1 0 2H7.8" /></svg>
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink">{card ? t('checkout.card') : t('checkout.crypto')}</span>
              <span className="block text-xs text-muted mt-0.5 leading-relaxed">{card ? t('checkout.card_desc') : t('checkout.crypto_desc')}</span>
            </span>
          </span>
          <span className="mt-3.5 flex flex-wrap items-center gap-1.5" dir="ltr">
            {card
              ? <>{CARD_BRANDS.map(b => <CardBadge key={b} brand={b} />)}<span className="ms-1 inline-flex items-center gap-1 rounded-md border border-white/10 px-1.5 py-[3px] text-[9px] font-semibold tracking-wide text-muted"><svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z" /></svg>3-D SECURE</span></>
              : <><CoinStack /><span className="ms-1.5 text-[11px] text-muted">USDT · USDC · BTC · ETH</span></>}
          </span>
        </span>
      </label>
    );
  };

  const choice = method === 'arrows' ? lookupCurrency(currency) : null;
  const payLabel = paying ? t('checkout.redirecting') : t('checkout.pay', { amount: ltr(money(total)) });

  return (
    <PageShell width="max-w-6xl">
      <FadeIn>
        <Link to={`/bots/${p.slug}`}
          className="inline-flex items-center gap-2 text-xs text-muted hover:text-ink transition-colors mb-8 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
          <Arrow className="rotate-180" /> {t('checkout.back_to', { name: botName })}
        </Link>
        <div><Eyebrow>{t('checkout.eyebrow')}</Eyebrow></div>
        <PageTitle className="mb-10">{t('checkout.title')}</PageTitle>
        {/* Mobile: what you're buying, before the form (the full ticket sits below it). */}
        <div className="lg:hidden -mt-4 mb-10 flex items-center justify-between gap-3 rounded-card border border-primary/40 bg-primary/[0.08] px-4 py-3.5">
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink truncate">{botName}</p>
            <p className="text-xs text-lavender">{planLabel}</p>
          </div>
          <p className="text-xl font-medium text-ink" dir="ltr">{money(total)}</p>
        </div>
      </FadeIn>

      <form onSubmit={pay} noValidate className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-10 lg:gap-14 items-start">
        {/* ---------------- Start: details */}
        <FadeIn delay={0.06} className="flex flex-col gap-12">
          <Section n={1} title={t('checkout.your_details')}
            aside={!isSignedIn && (
              <Link to={`/login?next=${encodeURIComponent(`/checkout/${packageId}`)}`} className="text-xs text-lavender hover:text-ink transition-colors whitespace-nowrap">
                {t('checkout.have_account')}
              </Link>
            )}>
            {isSignedIn ? (
              <Card plain className="p-5 flex items-center gap-4">
                <span className="w-11 h-11 rounded-full bg-gradient-to-br from-lavender to-primary text-white font-medium flex items-center justify-center shrink-0" aria-hidden="true">
                  {(user?.name?.[0] ?? '•').toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-muted">{t('checkout.signed_in_as')}</p>
                  <p className="text-sm font-medium text-ink truncate">{user?.name ?? t('nav.account')}</p>
                  {(user?.email || user?.phone) && <p className="text-xs text-muted truncate" dir="ltr">{user?.email || user?.phone}</p>}
                </div>
              </Card>
            ) : (
              <fieldset disabled={paying} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <legend className="sr-only">{t('checkout.your_details')}</legend>
                <Field label={t('auth.name')} autoComplete="name" value={name} onChange={e => setName(e.target.value.slice(0, 120))} error={errors.name || undefined} required className="sm:col-span-2" />
                <PhoneField label={t('checkout.phone_label')} country={country} onCountry={setCountry} value={phone} onChange={setPhone} error={errors.phone || undefined} required />
                <Field label={t('checkout.email_optional')} type="email" autoComplete="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} error={errors.email || undefined} hint={t('checkout.email_hint')} />
                <p className="sm:col-span-2 text-xs text-muted/80 leading-relaxed">{t('checkout.guest_note')}</p>
              </fieldset>
            )}
          </Section>

          <Section n={2} title={t('checkout.payment_method')}>
            {methods.status === 'loading' && (
              <div className="flex items-center gap-2 text-sm text-muted" role="status"><Spinner /> {t('checkout.loading_methods')}</div>
            )}
            {noMethods && <Alert>{t('checkout.no_methods')}</Alert>}
            {methods.status === 'ready' && methods.codes.length > 0 && (
              <div role="radiogroup" aria-label={t('checkout.payment_method')} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {methods.codes.map(methodCard)}
              </div>
            )}
            {errors.method && <p className="mt-2 text-xs text-danger">{errors.method}</p>}
            {method === 'ngenius' && <p className="mt-3 text-xs text-muted/80 leading-relaxed">{t('checkout.card_aed')}</p>}

            {method === 'arrows' && (
              <CryptoPicker value={currency} disabled={paying} error={errors.currency || undefined}
                onChange={c => { setCurrency(c); if (c) setErrors(prev => { const next = { ...prev }; delete next.currency; return next; }); }} />
            )}
          </Section>

          <Section n={3} title={t('checkout.coupon')}>
            {coupon ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-success/35 bg-success/[0.07] px-4 py-3">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink/85">
                  <span className="rounded-full bg-success/15 px-2.5 py-0.5 font-medium text-success" dir="ltr">{coupon.code}</span>
                  {t('checkout.coupon_applied', { amount: ltr(money(discount)) })}
                </span>
                <button type="button" onClick={() => { setCoupon(null); setCouponInput(''); }}
                  className="shrink-0 rounded-full px-2 py-1 text-xs text-muted hover:text-danger transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">{t('checkout.remove')}</button>
              </div>
            ) : (
              <div className="flex gap-2 items-start">
                <div className="flex-1 min-w-0">
                  <Field label={t('checkout.coupon_code')} value={couponInput} dir="ltr" autoComplete="off" autoCapitalize="characters"
                    onChange={e => { setCouponInput(e.target.value.toUpperCase().slice(0, 50)); setCouponError(''); }}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void applyCoupon(); } }}
                    error={couponError || undefined} placeholder="PROMO2026" />
                </div>
                <Button type="button" variant="outline" onClick={() => void applyCoupon()} loading={couponBusy} disabled={!couponInput.trim()} className="mt-[1.625rem] min-h-[50px]">
                  {t('checkout.apply')}
                </Button>
              </div>
            )}
          </Section>
        </FadeIn>

        {/* ---------------- End: order ticket */}
        <FadeIn delay={0.12} className="lg:sticky lg:top-28">
          <Card className="p-2.5">
            <BotImage product={p} sizes="(min-width: 1024px) 380px, 92vw" className="rounded-[14px] ring-1 ring-white/10" />
            <div className="px-4 sm:px-5 pt-5 pb-4">
              <p className="text-[11px] text-lavender uppercase tracking-[0.18em] rtl:tracking-normal">{t('checkout.summary')}</p>
              <h2 className="mt-2 text-xl font-medium text-ink leading-tight">{botName}</h2>
              <p className="text-xs text-muted mt-1">{planLabel} · {p.platform} · <bdi>{p.pair.split('·')[0].trim()}</bdi></p>

              {/* Perforation */}
              <div className="relative my-6 -mx-[1.625rem] sm:-mx-[1.875rem]" aria-hidden="true">
                <div className="border-t border-dashed border-white/15" />
                <span className="absolute -start-2 -top-2 w-4 h-4 rounded-full bg-bg" />
                <span className="absolute -end-2 -top-2 w-4 h-4 rounded-full bg-bg" />
              </div>

              <dl className="flex flex-col gap-3 text-sm">
                <Row label={t('checkout.subtotal')}><span dir="ltr">{money(price)}</span></Row>
                {coupon && (
                  <div className="flex justify-between gap-3"><dt className="text-success/90">{t('checkout.discount')}</dt><dd className="text-success" dir="ltr">−{money(discount)}</dd></div>
                )}
                <div className="flex justify-between items-baseline gap-3 pt-4 mt-1 border-t border-line">
                  <dt className="text-ink font-medium">{t('checkout.total')}</dt>
                  <dd className="text-4xl font-medium tracking-tight text-lavender" dir="ltr">{money(total)}</dd>
                </div>
              </dl>

              {method === 'arrows' && (
                <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface px-3.5 py-2.5">
                  <span className="text-xs text-muted">{t('checkout.pick_currency')}</span>
                  {choice ? (
                    <span className="inline-flex items-center gap-2 rounded-full border border-primary/50 bg-primary/15 py-1 ps-1 pe-3 text-xs font-medium text-ink" dir="ltr">
                      <span className="relative inline-flex">
                        <CoinIcon code={choice.coin.coin} className="h-5 w-5" />
                        {choice.network.icon !== choice.coin.coin && (
                          <span className="absolute -bottom-1 -right-1 rounded-full ring-2 ring-card"><CoinIcon code={choice.network.icon} className="h-2.5 w-2.5" /></span>
                        )}
                      </span>
                      {choice.coin.coin} <span className="text-lavender">·</span> {networkShort(choice.network)}
                    </span>
                  ) : (
                    <span className={`text-xs ${errors.currency ? 'text-danger' : 'text-muted/80'}`}>{t('cpay.choose_prompt')}</span>
                  )}
                </div>
              )}

              {formError && <div className="mt-5"><Alert>{formError}</Alert></div>}

              <Button type="submit" variant="light" size="lg" loading={paying} disabled={!method || noMethods || methods.status === 'loading'} className="w-full mt-6">
                {payLabel}
              </Button>
              <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted mt-4 text-center">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                {method === 'arrows' ? t('checkout.secure_crypto') : t('checkout.secure_card')}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5" dir="ltr">
                {CARD_BRANDS.map(b => <CardBadge key={b} brand={b} className="h-[18px]" />)}
                <span className="mx-1 h-3 w-px bg-white/15" aria-hidden="true" />
                <CoinStack size="h-[18px] w-[18px]" />
              </div>
            </div>
          </Card>
          <p className="text-[10px] text-muted/60 text-center mt-4 leading-relaxed px-4">{t('pricing.disclaimer')}</p>
        </FadeIn>
      </form>
    </PageShell>
  );
}
