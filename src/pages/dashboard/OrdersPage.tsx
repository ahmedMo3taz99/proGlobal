import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BotImage from '../../components/BotImage';
import { StatusPill } from '../../components/store/ui';
import { useCatalog } from '../../lib/catalog';
import { date, money } from '../../lib/format';
import { isPaid } from '../../lib/store';
import type { Lang, PackageOrder } from '../../lib/types';
import { Icon } from './icons';
import { bucketOf, orderDate, orderInfo, useOrders, type OrderBucket } from './model';
import { errorMessage } from './resource';
import { BrowseCta, EmptyState, ErrorState, FilterChips, LoadingBlock, MethodLabel, PageHeader, Panel } from './parts';

type Filter = 'all' | OrderBucket;

export default function OrdersPage() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const navigate = useNavigate();
  const orders = useOrders();
  const catalog = useCatalog();
  const bots = catalog.status === 'ready' ? catalog.bots : null;
  const [filter, setFilter] = useState<Filter>('all');

  const list = orders.data ?? [];
  const count = (b: OrderBucket) => list.filter(o => bucketOf(o) === b).length;
  const shown = filter === 'all' ? list : list.filter(o => bucketOf(o) === filter);

  const label = (o: PackageOrder) => {
    const info = orderInfo(bots, o, t, lang);
    return { info, name: info.name || o.package?.name || t('account.order') };
  };

  return (
    <>
      <PageHeader title={t('dashboard.orders.title')} sub={t('dashboard.orders.sub')} />

      {orders.loading ? <Panel><LoadingBlock rows={5} /></Panel>
        : orders.error ? <Panel><ErrorState message={errorMessage(orders.error, '')} onRetry={orders.reload} /></Panel>
        : list.length === 0 ? <Panel><EmptyState icon="receipt" title={t('dashboard.orders.empty_title')} body={t('dashboard.orders.empty_body')} action={<BrowseCta />} /></Panel>
        : (
          <>
            <div className="mb-5">
              <FilterChips<Filter> value={filter} onChange={setFilter} label={t('dashboard.orders.title')}
                options={[
                  { key: 'all', label: t('dashboard.common.all'), count: list.length },
                  { key: 'paid', label: t('dashboard.orders.filter_paid'), count: count('paid') },
                  { key: 'pending', label: t('dashboard.orders.filter_pending'), count: count('pending') },
                  { key: 'failed', label: t('dashboard.orders.filter_failed'), count: count('failed') },
                ]} />
            </div>

            {shown.length === 0 ? <Panel><EmptyState icon="receipt" title={t('dashboard.orders.filtered_empty')} compact /></Panel> : (
              <>
                {/* Desktop: table */}
                <div className="hidden md:block pg-glow-card overflow-hidden">
                  <table className="w-full text-sm">
                    <caption className="sr-only">{t('dashboard.orders.title')}</caption>
                    <thead>
                      <tr className="text-[11px] text-muted border-b border-line">
                        <th scope="col" className="text-start font-medium px-5 py-3.5">{t('dashboard.orders.col_order')}</th>
                        <th scope="col" className="text-start font-medium px-3 py-3.5">{t('dashboard.orders.col_date')}</th>
                        <th scope="col" className="text-start font-medium px-3 py-3.5">{t('dashboard.orders.col_method')}</th>
                        <th scope="col" className="text-end font-medium px-3 py-3.5">{t('dashboard.orders.col_amount')}</th>
                        <th scope="col" className="text-start font-medium px-3 py-3.5">{t('dashboard.orders.col_status')}</th>
                        <th scope="col" className="px-5 py-3.5"><span className="sr-only">{t('dashboard.orders.col_actions')}</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {shown.map(o => {
                        const { info, name } = label(o);
                        return (
                          <tr key={o.id} onClick={e => { if (!(e.target as HTMLElement).closest('a,button')) navigate(`/dashboard/orders/${o.id}`); }}
                            className="hover:bg-white/[0.025] transition-colors cursor-pointer">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3 min-w-0">
                                {info.product
                                  ? <BotImage product={info.product} ratio={false} sizes="48px" className="w-12 h-9 rounded-lg shrink-0 border border-line" />
                                  : <span className="w-12 h-9 rounded-lg bg-primary/10 border border-line flex items-center justify-center text-lavender shrink-0"><Icon name="bot" size={16} /></span>}
                                <div className="min-w-0">
                                  <Link to={`/dashboard/orders/${o.id}`} className="block text-ink font-medium truncate hover:text-lavender transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                                    <bdi>{name}</bdi>{info.plan && <span className="text-muted font-normal"> · <bdi>{info.plan}</bdi></span>}
                                  </Link>
                                  <span className="block font-mono text-[11px] text-muted/80 truncate mt-0.5" dir="ltr">{o.order_number}</span>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3.5 text-muted whitespace-nowrap">{date(orderDate(o), lang)}</td>
                            <td className="px-3 py-3.5 text-ink/85 whitespace-nowrap"><MethodLabel method={o.payment_method} /></td>
                            <td className="px-3 py-3.5 text-end text-ink font-medium tabular-nums whitespace-nowrap"><bdi dir="ltr">{money(o.price)}</bdi></td>
                            <td className="px-3 py-3.5"><StatusPill status={String(o.payment_status)} /></td>
                            <td className="px-5 py-3.5 text-end whitespace-nowrap">
                              {isPaid(o.payment_status) && (
                                <Link to={`/dashboard/orders/${o.id}/invoice`} className="inline-flex items-center gap-1.5 text-xs font-medium text-lavender hover:text-ink transition-colors rounded-full px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                                  <Icon name="file" size={14} />{t('dashboard.orders.invoice')}
                                </Link>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile: cards */}
                <ul className="md:hidden flex flex-col gap-3 pg-enter-stagger">
                  {shown.map(o => {
                    const { info, name } = label(o);
                    return (
                      <li key={o.id} className="pg-glow-card p-4">
                        <Link to={`/dashboard/orders/${o.id}`} className="flex items-start gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                          {info.product
                            ? <BotImage product={info.product} ratio={false} sizes="56px" className="w-14 h-11 rounded-lg shrink-0 border border-line" />
                            : <span className="w-14 h-11 rounded-lg bg-primary/10 border border-line flex items-center justify-center text-lavender shrink-0"><Icon name="bot" size={18} /></span>}
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm text-ink font-medium truncate"><bdi>{name}</bdi></span>
                            {info.plan && <span className="block text-xs text-muted mt-0.5">{info.plan}</span>}
                            <span className="block font-mono text-[10.5px] text-muted/70 truncate mt-1" dir="ltr">{o.order_number}</span>
                          </span>
                          <span className="text-base font-medium text-ink tabular-nums shrink-0" dir="ltr">{money(o.price)}</span>
                        </Link>
                        <div className="mt-3.5 pt-3 border-t border-line flex items-center gap-3 flex-wrap">
                          <StatusPill status={String(o.payment_status)} />
                          <span className="text-[11px] text-muted">{date(orderDate(o), lang)}</span>
                          <span className="text-[11px] text-muted"><MethodLabel method={o.payment_method} /></span>
                          {isPaid(o.payment_status) && (
                            <Link to={`/dashboard/orders/${o.id}/invoice`} className="ms-auto inline-flex items-center gap-1 text-xs font-medium text-lavender rounded-full px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                              <Icon name="file" size={14} />{t('dashboard.orders.invoice')}
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </>
        )}
    </>
  );
}
