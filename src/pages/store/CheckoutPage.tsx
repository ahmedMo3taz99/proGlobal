import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { findPackage, useCatalog } from '../../lib/catalog';
import { CRYPTO_CURRENCIES, nextStepFor, rememberOrder, storeCryptoPayment } from '../../lib/checkout';
import { ltr, money } from '../../lib/format';
import { claimedCode } from '../../lib/offer';
import type { CouponCheck, PaymentMethodCode } from '../../lib/types';
import { defaultCountry, localDigits } from '../../data/countries';
import BotVisual from '../../components/BotVisual';
import { Alert, Button, Card, Eyebrow, FadeIn, Field, PageShell, PhoneField, Spinner } from '../../components/store/ui';
import { EMAIL_RE, phoneDigitsOk } from '../auth/AuthFrame';

type MethodsState = { status: 'loading' } | { status: 'ready'; codes: PaymentMethodCode[] } | { status: 'error' };

function Section({ n, title, children, aside }: { n: number; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="relative">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="flex items-center gap-3 font-display font-bold text-base sm:text-lg text-[#F0F0FF]">
          <span className="w-7 h-7 rounded-lg border border-[#9333EA]/35 bg-[#9333EA]/10 text-[#C084FC] font-mono text-[11px] flex items-center justify-center">{n}</span>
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
  const { isSignedIn, user } = useAuth();
  const catalog = useCatalog();

  const [methods, setMethods] = useState<MethodsState>({ status: 'loading' });
  const [method, setMethod] = useState<PaymentMethodCode | null>(null);
  const [currency, setCurrency] = useState(CRYPTO_CURRENCIES[0].code);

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

  useEffect(() => { window.scrollTo(0, 0); }, []);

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
        setMethod(uniq[0] ?? null);
      })
      .catch(() => { if (alive) setMethods({ status: 'error' }); });
    return () => { alive = false; };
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
      if (!EMAIL_RE.test(email.trim())) e.email = t('auth.err_email');
      if (phone.trim() && !phoneDigitsOk(phone)) e.phone = t('auth.err_phone');
    }
    if (!method) e.method = t('checkout.err_method');
    return e;
  };

  const pay = async (ev?: FormEvent) => {
    ev?.preventDefault();
    if (paying || !hit || !method) return;
    const e = validate();
    setErrors(e);
    setFormError('');
    if (Object.keys(e).length) {
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }
    setPaying(true);
    try {
      const origin = window.location.origin;
      const order = await api.createOrder({
        package_id: packageId,
        payment_method: method,
        coupon_code: coupon?.code ?? null,
        ...(method === 'arrows' ? { currency } : {}),
        // The API keeps only the host and appends /payment/callback itself.
        ...(origin.startsWith('https://') ? { return_url: origin } : {}),
        ...(isSignedIn
          ? (user?.name ? { customer_name: user.name } : {})
          : {
              customer_name: name.trim(),
              customer_email: email.trim().toLowerCase(),
              // Contract §5: local number + country code with '+'.
              ...(phone.trim() ? { customer_phone: localDigits(phone), customer_country_code: `+${country.dial}` } : {}),
            }),
      });
      rememberOrder(order.order_id);
      const step = nextStepFor(order, method === 'arrows' ? currency : '');
      if (step.kind === 'activated') navigate(`/payment/callback?status=success&order_id=${step.orderId}`);
      else if (step.kind === 'crypto') {
        // Payment details travel in router state + sessionStorage, never in the URL.
        storeCryptoPayment(step.payment);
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
        <div className="flex items-center justify-center gap-3 py-40 font-body text-sm text-[#F0F0FF]/50" role="status">
          <Spinner className="text-[#9333EA]" size={20} /> {t('checkout.loading')}
        </div>
      </PageShell>
    );
  }

  if (catalog.status === 'error' || !hit) {
    return (
      <PageShell width="max-w-xl">
        <Card className="p-8 sm:p-10 text-center">
          <h1 className="font-display font-bold text-2xl text-[#F0F0FF] mb-3">
            {catalog.status === 'error' ? t('store.offline_title') : t('checkout.not_found_title')}
          </h1>
          <p className="font-body text-sm text-[#F0F0FF]/50 mb-8 leading-relaxed">
            {catalog.status === 'error' ? t('store.offline_body') : t('checkout.not_found_body')}
          </p>
          <Link to="/bots" className="inline-flex bg-[#9333EA] text-[#030303] font-body font-bold text-sm px-7 py-3 rounded-full hover:bg-[#F0F0FF] transition-colors">
            {t('checkout.browse_bots')}
          </Link>
        </Card>
      </PageShell>
    );
  }

  const { bot, plan } = hit;
  const p = bot.product;
  const accent = p.accentColor;
  const planLabel = plan.key ? t(`pricing.${plan.key}`) : t('pricing.months', { count: plan.months ?? 1 });
  const noMethods = methods.status === 'error' || (methods.status === 'ready' && methods.codes.length === 0);

  const methodCard = (code: PaymentMethodCode) => {
    const selected = method === code;
    const card = code === 'ngenius';
    return (
      <label key={code}
        className={`relative flex items-start gap-3 rounded-2xl border p-4 cursor-pointer transition-all duration-300 ${selected ? 'bg-[#9333EA]/[0.07]' : 'hover:border-[#9333EA]/30'}`}
        style={{ borderColor: selected ? '#9333EA99' : '#1A1A2E' }}>
        <input type="radio" name="method" value={code} checked={selected} onChange={() => setMethod(code)} className="sr-only peer"
          aria-label={card ? t('checkout.card') : t('checkout.crypto')} />
        <span className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#00E5FF]/60 ${selected ? 'border-[#9333EA]' : 'border-[#F0F0FF]/25'}`}>
          {selected && <span className="w-1.5 h-1.5 rounded-full bg-[#9333EA]" />}
        </span>
        <span className="flex-1 min-w-0">
          <span className="flex items-center justify-between gap-2">
            <span className="font-body font-semibold text-sm text-[#F0F0FF]">{card ? t('checkout.card') : t('checkout.crypto')}</span>
            <span className="flex items-center gap-1" aria-hidden="true" dir="ltr">
              {card
                ? ['VISA', 'MC', 'AMEX'].map(b => <span key={b} className="font-mono text-[8px] font-bold px-1.5 py-0.5 rounded border border-[#1A1A2E] text-[#F0F0FF]/50">{b}</span>)
                : ['USDT', 'BTC', 'ETH'].map(b => <span key={b} className="font-mono text-[8px] font-bold px-1.5 py-0.5 rounded border border-[#00E5FF]/20 text-[#00E5FF]/70">{b}</span>)}
            </span>
          </span>
          <span className="block font-body text-xs text-[#F0F0FF]/45 mt-1 leading-relaxed">{card ? t('checkout.card_desc') : t('checkout.crypto_desc')}</span>
        </span>
      </label>
    );
  };

  const payLabel = paying ? t('checkout.redirecting') : t('checkout.pay', { amount: ltr(money(total)) });

  return (
    <PageShell width="max-w-6xl">
      <FadeIn>
        <Link to={`/bots/${p.slug}`} className="flex w-fit items-center gap-1 font-body text-xs text-[#F0F0FF]/40 hover:text-[#9333EA] transition-colors mb-8">
          <span className="rtl:-scale-x-100 inline-block">←</span> {t('checkout.back_to', { name: isAr ? p.nameAr : p.nameEn })}
        </Link>
        <Eyebrow color={accent}>{t('checkout.eyebrow')}</Eyebrow>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl md:text-5xl text-[#F0F0FF] tracking-[-0.03em] rtl:tracking-normal leading-tight mb-10">
          {t('checkout.title')}
        </h1>
        {/* Mobile: what you're buying, before the form (the full ticket sits below it). */}
        <div className="lg:hidden -mt-4 mb-8 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3" style={{ borderColor: accent + '35', background: accent + '0A' }}>
          <div className="min-w-0">
            <p className="font-display font-bold text-sm text-[#F0F0FF] truncate">{isAr ? p.nameAr : p.nameEn}</p>
            <p className="font-body text-[11px]" style={{ color: accent }}>{planLabel}</p>
          </div>
          <p className="font-display font-extrabold text-xl text-[#F0F0FF]" dir="ltr">{money(total)}</p>
        </div>
      </FadeIn>

      <form onSubmit={pay} noValidate className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-8 lg:gap-12 items-start">
        {/* ---------------- Left: details */}
        <FadeIn delay={0.05} className="flex flex-col gap-10">
          <Section n={1} title={t('checkout.your_details')}
            aside={!isSignedIn && (
              <Link to={`/login?next=${encodeURIComponent(`/checkout/${packageId}`)}`} className="font-body text-xs text-[#C084FC] hover:text-[#F0F0FF] transition-colors whitespace-nowrap">
                {t('checkout.have_account')}
              </Link>
            )}>
            {isSignedIn ? (
              <Card className="p-5 flex items-center gap-4">
                <span className="w-11 h-11 rounded-full bg-[#9333EA]/15 border border-[#9333EA]/30 text-[#C084FC] font-display font-bold flex items-center justify-center shrink-0" aria-hidden="true">
                  {(user?.name?.[0] ?? '•').toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="font-body text-[11px] text-[#F0F0FF]/40 uppercase tracking-wider rtl:tracking-normal">{t('checkout.signed_in_as')}</p>
                  <p className="font-body font-semibold text-sm text-[#F0F0FF] truncate">{user?.name ?? t('nav.account')}</p>
                  {(user?.email || user?.phone) && <p className="font-body text-xs text-[#F0F0FF]/45 truncate" dir="ltr">{user?.email || user?.phone}</p>}
                </div>
              </Card>
            ) : (
              <fieldset disabled={paying} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <legend className="sr-only">{t('checkout.your_details')}</legend>
                <Field label={t('auth.name')} autoComplete="name" value={name} onChange={e => setName(e.target.value.slice(0, 120))} error={errors.name || undefined} required className="sm:col-span-2" />
                <Field label={t('auth.email')} type="email" autoComplete="email" dir="ltr" value={email} onChange={e => setEmail(e.target.value)} error={errors.email || undefined} required hint={t('checkout.email_hint')} />
                <PhoneField label={t('checkout.phone_optional')} country={country} onCountry={setCountry} value={phone} onChange={setPhone} error={errors.phone || undefined} />
                <p className="sm:col-span-2 font-body text-xs text-[#F0F0FF]/40 leading-relaxed">{t('checkout.guest_note')}</p>
              </fieldset>
            )}
          </Section>

          <Section n={2} title={t('checkout.payment_method')}>
            {methods.status === 'loading' && (
              <div className="flex items-center gap-2 font-body text-sm text-[#F0F0FF]/45" role="status"><Spinner /> {t('checkout.loading_methods')}</div>
            )}
            {noMethods && <Alert>{t('checkout.no_methods')}</Alert>}
            {methods.status === 'ready' && methods.codes.length > 0 && (
              <div role="radiogroup" aria-label={t('checkout.payment_method')} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {methods.codes.map(methodCard)}
              </div>
            )}
            {errors.method && <p className="mt-2 font-body text-[11px] text-[#FF4D6D]">{errors.method}</p>}
            {method === 'ngenius' && <p className="mt-3 font-body text-[11px] text-[#F0F0FF]/40 leading-relaxed">{t('checkout.card_aed')}</p>}

            {method === 'arrows' && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden">
                <p className="font-body text-[11px] text-[#F0F0FF]/45 uppercase tracking-wider rtl:tracking-normal mt-6 mb-3">{t('checkout.pick_currency')}</p>
                <div role="radiogroup" aria-label={t('checkout.pick_currency')} className="grid grid-cols-4 gap-2" dir="ltr">
                  {CRYPTO_CURRENCIES.map(c => {
                    const on = currency === c.code;
                    return (
                      <button type="button" role="radio" aria-checked={on} key={c.code} onClick={() => setCurrency(c.code)} aria-label={`${c.label} ${c.net}`}
                        className={`rounded-xl border px-2 py-2.5 text-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/60 ${
                          on ? 'border-[#00E5FF]/60 bg-[#00E5FF]/[0.07]' : 'border-[#1A1A2E] hover:border-[#00E5FF]/30'}`}>
                        <span className={`block font-display font-bold text-sm ${on ? 'text-[#00E5FF]' : 'text-[#F0F0FF]/80'}`}>{c.label}</span>
                        <span className="block font-mono text-[9px] text-[#F0F0FF]/40 mt-0.5">{c.net}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </Section>

          <Section n={3} title={t('checkout.coupon')}>
            {coupon ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#22C55E]/35 bg-[#22C55E]/[0.06] px-4 py-3">
                <span className="flex flex-wrap items-center gap-x-2 font-body text-sm text-[#F0F0FF]/80">
                  <span className="font-mono font-bold text-[#22C55E]" dir="ltr">{coupon.code}</span>
                  {t('checkout.coupon_applied', { amount: ltr(money(discount)) })}
                </span>
                <button type="button" onClick={() => { setCoupon(null); setCouponInput(''); }}
                  className="font-body text-xs text-[#F0F0FF]/50 hover:text-[#FF4D6D] transition-colors cursor-pointer">{t('checkout.remove')}</button>
              </div>
            ) : (
              <div className="flex gap-2 items-start">
                <div className="flex-1">
                  <Field label={t('checkout.coupon_code')} value={couponInput} dir="ltr" autoComplete="off" autoCapitalize="characters"
                    onChange={e => { setCouponInput(e.target.value.toUpperCase().slice(0, 50)); setCouponError(''); }}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void applyCoupon(); } }}
                    error={couponError || undefined} placeholder="PROMO2026" />
                </div>
                <Button type="button" variant="ghost" onClick={() => void applyCoupon()} loading={couponBusy} disabled={!couponInput.trim()} className="mt-[26px] !py-3">
                  {t('checkout.apply')}
                </Button>
              </div>
            )}
          </Section>
        </FadeIn>

        {/* ---------------- Right: order ticket */}
        <FadeIn delay={0.1} className="lg:sticky lg:top-28">
          <Card className="overflow-hidden" style={{ borderColor: accent + '35' }}>
            <div className="relative h-36 bg-[#030303] p-3 overflow-hidden" dir="ltr">
              <div className="absolute inset-0 opacity-40 pointer-events-none" style={{ background: `radial-gradient(circle at 70% 40%, ${accent}30 0%, transparent 65%)` }} />
              <BotVisual product={p} height={120} />
              <span className="absolute top-3 start-3 font-mono text-[9px] px-2 py-1 rounded-md border" style={{ color: accent, borderColor: accent + '40', background: accent + '12' }}>{p.platform}</span>
            </div>
            <div className="p-6 sm:p-7">
              <p className="font-body text-[10px] text-[#F0F0FF]/40 uppercase tracking-[0.2em] rtl:tracking-normal mb-1">{t('checkout.summary')}</p>
              <h2 className="font-display font-extrabold text-xl text-[#F0F0FF] leading-tight">{isAr ? p.nameAr : p.nameEn}</h2>
              <p className="font-body text-xs font-medium mt-1" style={{ color: accent }}>{planLabel} · {p.pair.split('·')[0].trim()}</p>

              {/* Perforation */}
              <div className="relative my-6 -mx-6 sm:-mx-7" aria-hidden="true">
                <div className="border-t border-dashed border-[#1A1A2E]" />
                <span className="absolute -start-2 -top-2 w-4 h-4 rounded-full bg-[#030303] border border-[#1A1A2E]" />
                <span className="absolute -end-2 -top-2 w-4 h-4 rounded-full bg-[#030303] border border-[#1A1A2E]" />
              </div>

              <dl className="flex flex-col gap-2.5 font-body text-sm">
                <div className="flex justify-between gap-3"><dt className="text-[#F0F0FF]/50">{t('checkout.subtotal')}</dt><dd className="text-[#F0F0FF]/85" dir="ltr">{money(price)}</dd></div>
                {coupon && <div className="flex justify-between gap-3"><dt className="text-[#22C55E]/80">{t('checkout.discount')}</dt><dd className="text-[#22C55E]" dir="ltr">−{money(discount)}</dd></div>}
                <div className="flex justify-between items-baseline gap-3 pt-3 mt-1 border-t border-[#1A1A2E]">
                  <dt className="text-[#F0F0FF]/70 font-semibold">{t('checkout.total')}</dt>
                  <dd className="font-display font-extrabold text-3xl text-[#F0F0FF]" dir="ltr">{money(total)}</dd>
                </div>
              </dl>

              {formError && <div className="mt-5"><Alert>{formError}</Alert></div>}

              <Button type="submit" loading={paying} disabled={!method || noMethods || methods.status === 'loading'} accent={accent} className="w-full mt-6 !rounded-full !py-4">
                {payLabel}
              </Button>
              <p className="flex items-center justify-center gap-1.5 font-body text-[10px] text-[#F0F0FF]/35 mt-4 text-center">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
                {method === 'arrows' ? t('checkout.secure_crypto') : t('checkout.secure_card')}
              </p>
            </div>
          </Card>
          <p className="font-body text-[9px] text-[#F0F0FF]/25 text-center mt-4 leading-relaxed px-4">{t('pricing.disclaimer')}</p>
        </FadeIn>
      </form>
    </PageShell>
  );
}
