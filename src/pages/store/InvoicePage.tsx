import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { findPackage, useCatalog } from '../../lib/catalog';
import { date, isNumericId, money } from '../../lib/format';
import { isPaid } from '../../lib/store';
import type { Lang, PackageOrder } from '../../lib/types';
import { CONTACT_EMAIL } from '../../config/contact';
import { Alert, Button, PageShell, Spinner, StatusPill } from '../../components/store/ui';
import { Arrow } from '../../components/ui';

/**
 * Printable receipt for a paid package order, built from GET user/orders/packages/{id}.
 * (The API's own /invoice/{slug} page needs the order's invoice_slug, which the
 * user endpoints do not expose.)
 */
export default function InvoicePage({ embedded = false }: { embedded?: boolean }) {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const { user } = useAuth();
  const catalog = useCatalog();
  const [order, setOrder] = useState<PackageOrder | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isNumericId(id)) { setError(t('dashboard.orders.not_found', { defaultValue: t('common.err_generic') })); return; }
    api.order(id).then(setOrder).catch(err => setError(err instanceof ApiError ? err.message : t('common.err_generic')));
  }, [id, t]);

  const hit = order?.package?.id && catalog.status === 'ready' ? findPackage(catalog.bots, order.package.id) : null;
  const item = hit
    ? `${hit.bot.product.nameEn} — ${hit.plan.key ? t(`pricing.${hit.plan.key}`) : ''}`
    : order?.package?.name || order?.package?.description || '';
  const reg = import.meta.env.VITE_COMPANY_REG;
  const address = import.meta.env.VITE_COMPANY_ADDRESS?.trim() ?? '';

  // Print keeps a plain white sheet with black text: every colour below has a print: override.
  const muted = 'text-muted print:text-black/60';
  const label = 'text-[11px] uppercase tracking-[0.18em] rtl:tracking-normal text-lavender print:text-black/50';
  const rule = 'border-line print:border-black/15';

  const wrap = (children: ReactNode) => (embedded
    ? <div className="max-w-3xl mx-auto">{children}</div>
    : <PageShell width="max-w-3xl">{children}</PageShell>);

  return wrap(
    <>
      <div className="flex items-center justify-between gap-3 mb-8 print:hidden">
        <Link to={embedded && id ? `/dashboard/orders/${id}` : '/dashboard/orders'} className="inline-flex items-center gap-2 text-xs text-muted hover:text-ink transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
          <Arrow className="rotate-180" /> {embedded ? t('dashboard.orders.detail_title') : t('account.back')}
        </Link>
        {order && isPaid(order.payment_status) && <Button variant="outline" size="sm" onClick={() => window.print()}>{t('account.print')}</Button>}
      </div>

      {error && <Alert>{error}</Alert>}
      {!order && !error && (
        <div className="flex justify-center py-24 text-lavender" role="status" aria-label={t('account.loading')}><Spinner size={22} /></div>
      )}

      {order && !isPaid(order.payment_status) && (
        <Alert tone="info">{t('account.invoice_after_payment')}</Alert>
      )}

      {order && isPaid(order.payment_status) && (
        <article className="invoice-sheet pg-rise pg-glow-card p-7 sm:p-12 print:!bg-none print:bg-white print:text-black print:p-0 print:before:hidden print:after:hidden print:rounded-none print:animate-none">
          <header className={`flex flex-col sm:flex-row justify-between gap-6 pb-8 border-b ${rule}`}>
            <div dir="ltr" className="text-start">
              <p className="text-2xl font-medium text-ink print:text-black">Pro <span className="text-lavender print:text-black">Global</span> Solutions</p>
              <p className={`text-xs mt-2 leading-relaxed ${muted}`}>
                Pro Global Solutions LTD{address ? <><br />{address}</> : null}<br />{CONTACT_EMAIL}{reg ? <><br />Reg. No: {reg}</> : null}
              </p>
            </div>
            <div className="sm:text-end">
              <p className={label}>{t('account.invoice')}</p>
              <p className="font-mono text-sm text-ink print:text-black mt-1.5" dir="ltr">{order.order_number}</p>
              <p className={`text-xs mt-1 ${muted}`}>{date(order.created_at ?? order.date, lang)}</p>
              <div className="mt-2 print:hidden"><StatusPill status={String(order.payment_status)} /></div>
            </div>
          </header>

          <section className={`py-8 border-b ${rule}`}>
            <p className={`${label} mb-2`}>{t('account.billed_to')}</p>
            <p className="text-sm text-ink print:text-black">{user?.name}</p>
            {user?.email && !user.email.endsWith('@guest.temp') && <p className={`text-xs ${muted}`}><bdi dir="ltr">{user.email}</bdi></p>}
            {user?.phone && <p className={`text-xs ${muted}`}><bdi dir="ltr">{user.phone}</bdi></p>}
          </section>

          <table className="w-full text-sm my-8">
            <thead>
              <tr className={label}>
                <th scope="col" className="text-start font-medium pb-3">{t('account.item')}</th>
                <th scope="col" className="text-end font-medium pb-3">{t('payment.amount')}</th>
              </tr>
            </thead>
            <tbody>
              <tr className={`border-t ${rule}`}>
                <td className="py-4 text-ink print:text-black"><bdi>{item}</bdi></td>
                <td className="py-4 text-end text-ink print:text-black"><bdi dir="ltr">{money(order.original_price || order.price)}</bdi></td>
              </tr>
            </tbody>
          </table>

          <dl className="ms-auto max-w-xs flex flex-col gap-2.5 text-sm">
            {order.discount_amount > 0 && (
              <div className="flex justify-between"><dt className={muted}>{t('checkout.discount')}</dt><dd dir="ltr" className="text-ink print:text-black">−{money(order.discount_amount)}</dd></div>
            )}
            <div className={`flex justify-between items-baseline pt-3 border-t ${rule}`}>
              <dt className="font-medium text-ink print:text-black">{t('checkout.total')}</dt>
              <dd dir="ltr" className="text-3xl font-medium text-lavender print:text-black">{money(order.price)}</dd>
            </div>
            <div className="flex justify-between"><dt className={muted}>{t('account.method')}</dt><dd className="text-ink/90 print:text-black">{order.payment_method === 'arrows' ? t('checkout.crypto') : order.payment_method === 'tap' ? 'Tap' : t('checkout.card')}</dd></div>
          </dl>

          <p className="text-[11px] text-muted/70 print:text-black/50 mt-12 leading-relaxed">{t('footer.disclaimer')}</p>
        </article>
      )}
    </>,
  );
}
