import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { findPackage, useCatalog } from '../../lib/catalog';
import { date, money } from '../../lib/format';
import { isPaid } from '../../lib/store';
import type { Lang, PackageOrder } from '../../lib/types';
import { CONTACT_EMAIL } from '../../config/contact';
import { Alert, Button, PageShell, Spinner, StatusPill } from '../../components/store/ui';

/**
 * Printable receipt for a paid package order, built from GET user/orders/packages/{id}.
 * (The API's own /invoice/{slug} page needs the order's invoice_slug, which the
 * user endpoints do not expose.)
 */
export default function InvoicePage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const { user } = useAuth();
  const catalog = useCatalog();
  const [order, setOrder] = useState<PackageOrder | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!id) return;
    api.order(id).then(setOrder).catch(err => setError(err instanceof ApiError ? err.message : t('common.err_generic')));
  }, [id, t]);

  const hit = order?.package?.id && catalog.status === 'ready' ? findPackage(catalog.bots, order.package.id) : null;
  const item = hit
    ? `${hit.bot.product.nameEn} — ${hit.plan.key ? t(`pricing.${hit.plan.key}`) : ''}`
    : order?.package?.name || order?.package?.description || '';
  const reg = import.meta.env.VITE_COMPANY_REG;
  const address = import.meta.env.VITE_COMPANY_ADDRESS?.trim() ?? '';

  return (
    <PageShell width="max-w-3xl">
      <div className="flex items-center justify-between gap-3 mb-6 print:hidden">
        <Link to="/account" className="font-body text-xs text-[#F0F0FF]/45 hover:text-[#9333EA] transition-colors">
          <span className="rtl:-scale-x-100 inline-block">←</span> {t('account.back')}
        </Link>
        {order && isPaid(order.payment_status) && <Button variant="ghost" onClick={() => window.print()} className="!py-2.5">{t('account.print')}</Button>}
      </div>

      {error && <Alert>{error}</Alert>}
      {!order && !error && (
        <div className="flex justify-center py-24 text-[#9333EA]" role="status" aria-label={t('account.loading')}><Spinner size={22} /></div>
      )}

      {order && !isPaid(order.payment_status) && (
        <Alert tone="info">{t('account.invoice_after_payment')}</Alert>
      )}

      {order && isPaid(order.payment_status) && (
        <article className="invoice-sheet bg-[#0D0D0D] border border-[#1A1A2E] rounded-3xl p-7 sm:p-12 print:bg-white print:text-black print:border-0 print:rounded-none print:p-0">
          <header className="flex flex-col sm:flex-row justify-between gap-6 pb-8 border-b border-[#1A1A2E] print:border-black/15">
            <div dir="ltr" className="text-start">
              <p className="font-display font-bold text-2xl text-[#F0F0FF] print:text-black">Pro <span className="text-[#9333EA]">Global</span> Solutions</p>
              <p className="font-body text-xs text-[#F0F0FF]/45 print:text-black/60 mt-2 leading-relaxed">
                Pro Global Solutions LTD{address ? <><br />{address}</> : null}<br />{CONTACT_EMAIL}{reg ? <><br />Reg. No: {reg}</> : null}
              </p>
            </div>
            <div className="sm:text-end">
              <p className="font-body text-[10px] uppercase tracking-[0.2em] rtl:tracking-normal text-[#F0F0FF]/40 print:text-black/50">{t('account.invoice')}</p>
              <p className="font-mono text-sm text-[#F0F0FF] print:text-black mt-1" dir="ltr">{order.order_number}</p>
              <p className="font-body text-xs text-[#F0F0FF]/50 print:text-black/60 mt-1">{date(order.created_at ?? order.date, lang)}</p>
              <div className="mt-2 print:hidden"><StatusPill status={String(order.payment_status)} /></div>
            </div>
          </header>

          <section className="py-8 border-b border-[#1A1A2E] print:border-black/15">
            <p className="font-body text-[10px] uppercase tracking-[0.2em] rtl:tracking-normal text-[#F0F0FF]/40 print:text-black/50 mb-2">{t('account.billed_to')}</p>
            <p className="font-body text-sm text-[#F0F0FF] print:text-black">{user?.name}</p>
            {user?.email && !user.email.endsWith('@guest.temp') && <p className="font-body text-xs text-[#F0F0FF]/55 print:text-black/60" dir="ltr">{user.email}</p>}
            {user?.phone && <p className="font-body text-xs text-[#F0F0FF]/55 print:text-black/60" dir="ltr">{user.phone}</p>}
          </section>

          <table className="w-full font-body text-sm my-8">
            <thead>
              <tr className="text-[10px] uppercase tracking-wider rtl:tracking-normal text-[#F0F0FF]/40 print:text-black/50">
                <th scope="col" className="text-start font-medium pb-3">{t('account.item')}</th>
                <th scope="col" className="text-end font-medium pb-3">{t('payment.amount')}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-[#1A1A2E] print:border-black/15">
                <td className="py-4 text-[#F0F0FF] print:text-black">{item}</td>
                <td className="py-4 text-end text-[#F0F0FF] print:text-black" dir="ltr">{money(order.original_price || order.price)}</td>
              </tr>
            </tbody>
          </table>

          <dl className="ms-auto max-w-xs flex flex-col gap-2 font-body text-sm">
            {order.discount_amount > 0 && (
              <div className="flex justify-between"><dt className="text-[#F0F0FF]/50 print:text-black/60">{t('checkout.discount')}</dt><dd dir="ltr" className="text-[#F0F0FF] print:text-black">−{money(order.discount_amount)}</dd></div>
            )}
            <div className="flex justify-between items-baseline pt-3 border-t border-[#1A1A2E] print:border-black/15">
              <dt className="font-semibold text-[#F0F0FF]/80 print:text-black">{t('checkout.total')}</dt>
              <dd dir="ltr" className="font-display font-extrabold text-2xl text-[#F0F0FF] print:text-black">{money(order.price)}</dd>
            </div>
            <div className="flex justify-between"><dt className="text-[#F0F0FF]/50 print:text-black/60">{t('account.method')}</dt><dd className="text-[#F0F0FF]/80 print:text-black">{order.payment_method === 'arrows' ? t('checkout.crypto') : t('checkout.card')}</dd></div>
          </dl>

          <p className="font-body text-[10px] text-[#F0F0FF]/30 print:text-black/50 mt-12 leading-relaxed">{t('footer.disclaimer')}</p>
        </article>
      )}
    </PageShell>
  );
}
