import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PRODUCTS } from '../data/products';
import BotImage from '../components/BotImage';
import { useCatalog } from '../lib/catalog';
import { claimedCode } from '../lib/offer';
import { Alert, Button } from '../components/store/ui';
import { Arrow, Beams, Chip, Container, Frame, GlowCard, PillButton, Reveal, SectionHeading } from '../components/ui';

interface Props { onOpenModal: () => void; }

function Check({ className = '' }: { className?: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

export default function ProductDetailPage({ onOpenModal }: Props) {
  const { slug } = useParams<{ slug: string }>();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isAr = i18n.language === 'ar';

  const product = PRODUCTS.find(p => p.slug === slug);
  const catalog = useCatalog();
  // A code claimed from the promotion popup is applied by the checkout; say so here.
  const [promo] = useState(() => claimedCode());

  useEffect(() => {
    if (!product) navigate('/bots', { replace: true });
  }, [slug, product, navigate]);

  // "Renew" links from the dashboard land on /bots/<slug>#plans.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== '#plans') return;
    const id = window.setTimeout(() => document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    return () => window.clearTimeout(id);
  }, [hash, slug]);

  if (!product) return null;

  const others = PRODUCTS.filter(p => p.slug !== slug);
  const live = catalog.status === 'ready' ? catalog.bots.get(product.slug) : undefined;
  const loading = catalog.status === 'loading';
  // API unreachable, or this bot is not on sale in the API yet.
  const offline = catalog.status === 'error' || (catalog.status === 'ready' && !live);
  const plans: { label: string; price: number; badge?: 'popular' | 'best'; packageId: number | null }[] = live
    ? live.plans.map(pl => ({
        label: pl.key ? t(`pricing.${pl.key}`) : t('pricing.months', { count: pl.months ?? 1 }),
        price: pl.price, badge: pl.badge, packageId: pl.packageId,
      }))
    : product.plans.map(pl => ({ label: t(`pricing.${pl.labelKey}`), price: pl.price, badge: pl.badge, packageId: null }));
  const whatsapp = import.meta.env.VITE_WHATSAPP ?? '';
  const waLink = `https://wa.me/${whatsapp.replace(/[^0-9]/g, '')}`;
  const name = isAr ? product.nameAr : product.nameEn;

  const specs = [
    { label: t('products.stat_market'), value: product.pair.split('·')[0].trim() },
    { label: t('products.stat_strategy'), value: isAr ? product.strategyAr : product.strategyEn },
    { label: t('products.stat_platform'), value: product.platform },
    { label: t('products.stat_timeframe'), value: product.timeframe },
  ];

  return (
    <>
      {/* ---------------- Hero */}
      <Frame as="section" className="pt-28 sm:pt-36 pb-16 sm:pb-24">
        <Beams />
        <Container className="relative z-10">
          <Link to="/bots"
            className="pg-rise inline-flex items-center gap-2 text-xs text-muted hover:text-ink transition-colors mb-8 sm:mb-10 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
            <Arrow className="rotate-180" /> {t('products.back_to_bots')}
          </Link>

          <div key={slug} className="pg-enter-stagger grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-10 lg:gap-16 items-center">
            <div className="order-last lg:order-none">
              <div className="flex flex-wrap gap-2 mb-6">
                <Chip active>{isAr ? product.strategyAr : product.strategyEn}</Chip>
                <Chip>{product.platform}</Chip>
                <Chip>{product.pair}</Chip>
                <Chip>{product.timeframe}</Chip>
              </div>

              <h1 className="pg-display text-4xl sm:text-5xl lg:text-6xl text-ink">
                <bdi>{name}</bdi>
              </h1>
              <p className="mt-3 text-base sm:text-lg text-lavender">{isAr ? product.taglineAr : product.taglineEn}</p>
              <p className="mt-5 text-sm sm:text-base text-muted leading-relaxed max-w-xl">{isAr ? product.descAr : product.descEn}</p>

              <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 rounded-card border border-line bg-card/60 overflow-hidden">
                {specs.map((s, i) => (
                  <div key={s.label}
                    className={`px-4 py-4 ${i % 2 ? 'border-s border-line' : ''} ${i > 1 ? 'border-t sm:border-t-0 border-line' : ''} ${i === 2 ? 'sm:border-s' : ''}`}>
                    <dt className="text-[11px] text-muted">{s.label}</dt>
                    <dd className="mt-1 text-sm font-medium text-ink"><bdi>{s.value}</bdi></dd>
                  </div>
                ))}
              </dl>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                {/* Store live: jump to the plans. Store off / API unavailable: capture the lead instead. */}
                <PillButton variant="light" size="lg" arrow
                  onClick={() => (offline ? onOpenModal() : document.getElementById('plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))}>
                  {offline ? t('nav.cta') : t('products.subscribe')}
                </PillButton>
                {whatsapp && (
                  <PillButton variant="outline" size="lg" href={waLink} target="_blank">{t('products.free_demo')}</PillButton>
                )}
              </div>
            </div>

            <div className="relative">
              <div aria-hidden="true" className="absolute -inset-10 rounded-full bg-primary/20 blur-[80px] pointer-events-none" />
              <GlowCard lift={false} className="relative p-2.5 sm:p-3">
                <BotImage key={product.slug} product={product} priority alt={name} sizes="(min-width: 1024px) 600px, 92vw" className="rounded-[14px]" />
              </GlowCard>
            </div>
          </div>
        </Container>
      </Frame>

      {/* ---------------- Features */}
      <section className="py-16 sm:py-24">
        <Container>
          <SectionHeading eyebrow={name} title={t('products.features_title')} aside={t('products.features_sub')} />
          <ul className="mt-10 sm:mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {product.features.map((f, i) => (
              <Reveal as="li" key={i} delay={i * 70}
                className="rounded-card border border-line bg-card/60 p-5 sm:p-6 flex flex-col gap-6">
                <span className="text-[1.75rem] leading-none font-medium tabular-nums text-lavender" aria-hidden="true">0{i + 1}</span>
                <span className="text-sm sm:text-[15px] text-ink/90 leading-relaxed">{isAr ? f.ar : f.en}</span>
              </Reveal>
            ))}
          </ul>
        </Container>
      </section>

      {/* ---------------- Plans: live prices & package ids from the API; static prices (no buying) if it is unreachable */}
      <Frame as="section" id="plans" className="scroll-mt-20 py-16 sm:py-24">
        <div aria-hidden="true" className="absolute inset-0 pg-violet-wash opacity-70 pointer-events-none" />
        <Container className="relative z-10">
          <SectionHeading align="center" eyebrow={t('products.plans_eyebrow')} title={t('products.choose_plan')} aside={t('products.plans_sub')} />

          {offline && (
            <div className="max-w-xl mx-auto mt-10">
              <Alert tone="info">
                {t('store.offline_plans')}{' '}
                {whatsapp && <a href={waLink} target="_blank" rel="noopener noreferrer" className="text-lavender font-medium underline underline-offset-4 hover:text-ink">{t('store.contact_whatsapp')}</a>}
              </Alert>
            </div>
          )}
          {!offline && promo && (
            <p className="mt-8 flex justify-center">
              <span className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-lavender/30 bg-lavender/[0.08] px-4 py-2 text-xs sm:text-sm text-ink/90 text-center">
                <Chip active className="!py-0.5"><span dir="ltr">{promo}</span></Chip>
                {t('products.coupon_ready')}
              </span>
            </p>
          )}

          <div className={`mt-10 sm:mt-14 grid grid-cols-1 gap-5 items-stretch ${plans.length === 2 ? 'md:grid-cols-2 max-w-3xl mx-auto' : plans.length >= 3 ? 'md:grid-cols-3' : 'max-w-sm mx-auto'}`}>
            {plans.map((plan, i) => {
              const solid = plan.badge === 'popular';
              const canBuy = plan.packageId !== null;
              const cta = offline ? t('nav.cta') : t('products.subscribe');
              return (
                <Reveal key={plan.packageId ?? plan.label} delay={i * 100} className="flex">
                  <GlowCard solid={solid} number={`0${i + 1}`} className="w-full p-6 sm:p-7 flex flex-col">
                    <div className="flex flex-wrap items-center gap-2 pe-12 min-h-[28px]">
                      <span className={`text-sm font-medium ${solid ? 'text-white' : 'text-ink'}`}>{plan.label}</span>
                      {plan.badge && <Chip active={!solid} onSolid={solid}>{t(`pricing.${plan.badge}`)}</Chip>}
                    </div>

                    <p className={`mt-8 text-5xl font-medium tracking-tight ${solid ? 'text-white' : 'text-ink'}`}>
                      {loading
                        ? <span className="inline-block h-11 w-32 rounded-xl bg-white/10 animate-pulse align-middle" aria-hidden="true" />
                        : <bdi dir="ltr">{`$${plan.price.toLocaleString('en-US')}`}</bdi>}
                    </p>

                    <ul className={`mt-7 pt-6 border-t flex flex-col gap-3 flex-1 ${solid ? 'border-white/25' : 'border-line'}`}>
                      {['pricing.f1', 'pricing.f2', 'pricing.f3', 'pricing.f4'].map(f => (
                        <li key={f} className={`flex items-start gap-2.5 text-sm ${solid ? 'text-white/90' : 'text-muted'}`}>
                          <Check className={`mt-1 ${solid ? 'text-white' : 'text-lavender'}`} />
                          {t(f)}
                        </li>
                      ))}
                    </ul>

                    <Button variant={solid ? 'light' : 'primary'} size="lg" className="w-full mt-8"
                      onClick={() => { if (canBuy) navigate(`/checkout/${plan.packageId}`); else if (offline) onOpenModal(); }}
                      loading={loading}
                      aria-label={`${cta} — ${plan.label}`}>
                      {cta}
                    </Button>
                  </GlowCard>
                </Reveal>
              );
            })}
          </div>
          <p className="text-[11px] text-muted/60 text-center mt-8">{t('pricing.disclaimer')}</p>
        </Container>
      </Frame>

      {/* ---------------- Other bots */}
      <section className="py-16 sm:py-24">
        <Container>
          <h2 className="pg-display text-2xl sm:text-3xl text-ink mb-8">{t('products.also_like')}</h2>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {others.map(p => {
              const liveOther = catalog.status === 'ready' ? catalog.bots.get(p.slug) : undefined;
              const lowest = Math.min(...(liveOther ? liveOther.plans.map(pl => pl.price) : p.plans.map(pl => pl.price)));
              return (
                <li key={p.id} className="flex">
                  <GlowCard as="article" className="group w-full p-2.5 flex items-center gap-4 sm:gap-5">
                    <BotImage product={p} sizes="176px" className="w-32 sm:w-44 shrink-0 rounded-[14px]" />
                    <div className="min-w-0 flex-1 pe-2">
                      <h3 className="text-base sm:text-lg font-medium text-ink leading-tight">
                        <Link to={`/bots/${p.slug}`}
                          className="after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-lavender">
                          {isAr ? p.nameAr : p.nameEn}
                        </Link>
                      </h3>
                      <p className="mt-1 text-xs text-muted line-clamp-1">{isAr ? p.taglineAr : p.taglineEn}</p>
                      <p className="mt-3 text-lg font-medium text-lavender">
                        <span dir="ltr">${lowest.toLocaleString('en-US')}</span>
                        <span className="text-xs font-normal text-muted">{t('products.month')}</span>
                      </p>
                    </div>
                    <span aria-hidden="true"
                      className="hidden sm:flex me-3 w-10 h-10 shrink-0 rounded-full border border-white/15 items-center justify-center text-ink transition-colors duration-300 group-hover:bg-light group-hover:text-[#17131F] group-hover:border-light">
                      <Arrow />
                    </span>
                  </GlowCard>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>
    </>
  );
}
