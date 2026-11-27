import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { findPackage, useCatalog } from '../../lib/catalog';
import type { CheckoutDraft } from '../../lib/cryptoDraft';
import { money } from '../../lib/format';
import { Arrow } from '../ui';
import { Card, Eyebrow, FadeIn, PageShell, PageTitle, Spinner } from './ui';
import { CoinIcon } from './PaymentMarks';

function CheckIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

/**
 * 1 Coin → 2 Network → 3 Send payment → 4 Confirmation. `current` is the active step
 * (5 = everything done). Steps before it show a check.
 */
export function FlowStepper({ current }: { current: number }) {
  const { t } = useTranslation();
  const steps = [t('cpay.s_coin'), t('cpay.s_network'), t('cpay.s_send'), t('cpay.s_confirm')];
  return (
    <ol className="grid grid-cols-4 list-none" aria-label={t('cpay.progress')}>
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="relative flex flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
            {i > 0 && (
              <span aria-hidden="true" className="absolute top-4 end-1/2 w-full h-px">
                <span className={`block h-full mx-5 transition-colors duration-500 ${n <= current ? 'bg-primary' : 'bg-white/10'}`} />
              </span>
            )}
            <span className={`relative z-[1] flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors duration-500 ${
              done ? 'border-primary bg-primary text-white'
                : active ? 'border-lavender bg-bg text-lavender shadow-[0_0_0_4px_rgb(var(--pg-primary)/0.22)]'
                  : 'border-white/15 bg-bg text-muted'}`}>
              {done ? <CheckIcon /> : n}
              {done && <span className="sr-only"> — {t('cpay.step_done')}</span>}
            </span>
            <span className={`mt-2 px-1 text-[11px] sm:text-xs leading-tight ${active ? 'text-ink font-medium' : done ? 'text-ink/75' : 'text-muted'}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** What is being bought, from the catalog + the draft's validated coupon. */
function OrderMini({ draft, coin, network }: { draft: CheckoutDraft; coin?: string; network?: string }) {
  const { t, i18n } = useTranslation();
  const catalog = useCatalog();
  const hit = catalog.status === 'ready' ? findPackage(catalog.bots, draft.packageId) : null;
  if (!hit) {
    return (
      <Card plain className="p-5 flex items-center gap-2 text-xs text-muted" >
        {catalog.status === 'loading' ? <><Spinner /> {t('checkout.loading')}</> : t('checkout.not_found_title')}
      </Card>
    );
  }
  const { bot, plan } = hit;
  const name = i18n.language === 'ar' ? bot.product.nameAr : bot.product.nameEn;
  const planLabel = plan.key ? t(`pricing.${plan.key}`) : t('pricing.months', { count: plan.months ?? 1 });
  const price = plan.price;
  const c = draft.coupon;
  const total = c ? Math.max(0, c.final_price) : price;
  return (
    <Card className="p-5">
      <p className="text-[11px] text-lavender uppercase tracking-[0.18em] rtl:tracking-normal">{t('checkout.summary')}</p>
      <div className="mt-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-base font-medium text-ink leading-tight truncate">{name}</p>
          <p className="text-xs text-muted mt-1">{planLabel} · {bot.product.platform}</p>
        </div>
        <p className="text-2xl font-medium text-lavender shrink-0" dir="ltr">{money(total)}</p>
      </div>
      {c && (
        <p className="mt-3 flex items-center justify-between gap-2 text-xs">
          <span className="text-success/90">{t('checkout.discount')} <span className="rounded-full bg-success/15 px-2 py-0.5 text-success" dir="ltr">{c.code}</span></span>
          <span className="text-success" dir="ltr">−{money(Math.min(c.discount_amount, price))}</span>
        </p>
      )}
      {(coin || network) && (
        <div className="mt-4 pt-4 border-t border-line flex items-center justify-between gap-3 text-xs">
          <span className="text-muted">{t('checkout.pick_currency')}</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/50 bg-primary/15 py-1 ps-1 pe-3 font-medium text-ink" dir="ltr">
            {coin && <CoinIcon code={coin} className="h-5 w-5" />}{coin}{network && <><span className="text-lavender">·</span>{network}</>}
          </span>
        </div>
      )}
    </Card>
  );
}

/** Shared frame of the coin and network pages: back link, title, stepper, content + summary. */
export function CryptoFlowShell({ step, back, title, sub, draft, coin, network, children }: {
  step: number; back: { to: string; label: string }; title: string; sub?: string;
  draft: CheckoutDraft; coin?: string; network?: string; children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <PageShell width="max-w-5xl">
      <FadeIn>
        <Link to={back.to}
          className="inline-flex items-center gap-2 text-xs text-muted hover:text-ink transition-colors mb-7 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
          <Arrow className="rotate-180" /> {back.label}
        </Link>
        <div className="mb-8 sm:mb-10 max-w-2xl"><FlowStepper current={step} /></div>
        <Eyebrow>{t('crypto.eyebrow')}</Eyebrow>
        <PageTitle className="mb-2">{title}</PageTitle>
        {sub && <p className="text-sm text-muted leading-relaxed mb-8 max-w-xl">{sub}</p>}
      </FadeIn>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 lg:gap-10 items-start">
        <FadeIn delay={0.06} className="lg:order-2 lg:sticky lg:top-28">
          <OrderMini draft={draft} coin={coin} network={network} />
        </FadeIn>
        <FadeIn delay={0.1} className="lg:order-1 min-w-0">{children}</FadeIn>
      </div>
    </PageShell>
  );
}
