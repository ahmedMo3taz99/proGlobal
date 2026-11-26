import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import BotImage from '../../components/BotImage';
import { StatusPill } from '../../components/store/ui';
import { PillButton } from '../../components/ui';
import { accountApi } from '../../lib/accountApi';
import { useCatalog, type Catalog } from '../../lib/catalog';
import { date, money } from '../../lib/format';
import type { Lang, Subscription } from '../../lib/types';
import { Icon } from './icons';
import { describePackage, orderDate, subRows, useOrders, useSubscriptions, type SubRow } from './model';
import { errorMessage } from '../../lib/accountCache';
import { BrowseCta, DaysRing, Detail, Drawer, EmptyState, ErrorState, FilterChips, LoadingBlock, PageHeader, Panel, PeriodBar } from './parts';
import SubscriptionCard, { SubscriptionCardSkeleton } from './SubscriptionCard';

type Filter = 'all' | 'active' | 'expired';

export default function BotsPage() {
  const { t } = useTranslation();
  const subs = useSubscriptions();
  const catalog = useCatalog();
  const bots = catalog.status === 'ready' ? catalog.bots : null;
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<Filter>('all');

  const rows = subRows(subs.data);
  const counts = { all: rows.length, active: rows.filter(r => r.active).length, expired: rows.filter(r => !r.active).length };
  const shown = rows.filter(r => filter === 'all' || (filter === 'active' ? r.active : !r.active));
  const openKey = params.get('sub');
  const selected = openKey ? rows.find(r => r.key === openKey) ?? null : null;

  const open = (key: string) => setParams(p => { p.set('sub', key); return p; });
  const close = useCallback(() => setParams(p => { p.delete('sub'); return p; }, { replace: true }), [setParams]);

  return (
    <>
      <PageHeader title={t('dashboard.bots.title')} sub={t('dashboard.bots.sub')}
        actions={<PillButton to="/bots" variant="outline" size="sm" arrow>{t('dashboard.common.browse_bots')}</PillButton>} />

      {subs.loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"><SubscriptionCardSkeleton /><SubscriptionCardSkeleton /><SubscriptionCardSkeleton /></div>
      ) : subs.error ? (
        <Panel><ErrorState message={errorMessage(subs.error, '')} onRetry={subs.reload} /></Panel>
      ) : rows.length === 0 ? (
        <Panel><EmptyState icon="bot" title={t('dashboard.bots.empty_title')} body={t('dashboard.bots.empty_body')} action={<BrowseCta />} /></Panel>
      ) : (
        <>
          <div className="mb-5">
            <FilterChips<Filter> value={filter} onChange={setFilter} label={t('dashboard.bots.title')}
              options={[
                { key: 'all', label: t('dashboard.common.all'), count: counts.all },
                { key: 'active', label: t('dashboard.common.active'), count: counts.active },
                { key: 'expired', label: t('dashboard.common.expired'), count: counts.expired },
              ]} />
          </div>
          {shown.length === 0
            ? <Panel><EmptyState icon="bot" title={t('dashboard.bots.filtered_empty')} compact /></Panel>
            : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pg-enter-stagger" key={filter}>
                {shown.map(r => <SubscriptionCard key={r.key} row={r} bots={bots} onDetails={() => open(r.key)} />)}
              </div>
            )}
        </>
      )}

      <Drawer open={!!openKey && !subs.loading} onClose={close} title={t('dashboard.bots.detail_title')}
        footer={selected ? <DrawerActions row={selected} bots={bots} /> : undefined}>
        {selected ? <SubscriptionDetail row={selected} bots={bots} />
          : <EmptyState icon="bot" title={t('dashboard.bots.not_found')} compact />}
      </Drawer>
    </>
  );
}

function DrawerActions({ row, bots }: { row: SubRow; bots: Catalog | null }) {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const info = describePackage(bots, row.packageId, row.categoryName, row.time, t, lang);
  if (!info.slug) return null;
  return (
    <>
      <PillButton to={`/bots/${info.slug}#plans`} variant="primary" className="flex-1">{t('dashboard.bots.renew_cta')}</PillButton>
      <PillButton to={`/bots/${info.slug}`} variant="ghost">{t('dashboard.bots.open_bot_page')}</PillButton>
    </>
  );
}

function SubscriptionDetail({ row: base, bots }: { row: SubRow; bots: Catalog | null }) {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const orders = useOrders();
  // package_subscriptions rows can be refreshed one by one (GET user/subscriptions/{id}).
  const [fresh, setFresh] = useState<Subscription | null>(null);
  useEffect(() => {
    setFresh(null);
    if (base.source !== 'modern') return;
    let alive = true;
    accountApi.subscription(base.id).then(s => { if (alive) setFresh(s); }).catch(() => { /* list data is enough */ });
    return () => { alive = false; };
  }, [base.source, base.id]);

  const row: SubRow = fresh ? {
    ...base,
    start: fresh.start_date ?? base.start, end: fresh.end_date ?? base.end, active: !!fresh.is_active,
    time: fresh.package?.time ?? base.time,
    daysLeft: fresh.is_active ? (fresh.days_remaining ?? base.daysLeft) : 0,
  } : base;
  const info = describePackage(bots, row.packageId, row.categoryName, row.time, t, lang);
  const related = (orders.data ?? []).filter(o => row.packageId != null && o.package?.id === row.packageId);
  const left = row.daysLeft ?? 0;

  return (
    <div className="pb-6">
      {info.product && <BotImage product={info.product} sizes="440px" className="border-b border-line" />}
      <div className="px-5 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="pg-display text-2xl text-ink"><bdi>{info.name || t('dashboard.bots.subscription')}</bdi></h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusPill status={row.active ? 'active' : 'expired'} />
              {info.plan && <span className="pg-chip !py-0.5 !px-2.5 !text-[11px] !text-lavender !border-lavender/30">{info.plan}</span>}
            </div>
          </div>
          {row.active && <DaysRing remaining={row.daysLeft} total={row.totalDays} size={84}
            label={row.totalDays ? t('dashboard.bots.remaining_label', { count: left, total: row.totalDays }) : t('dashboard.common.days_left', { count: left })} />}
        </div>

        {row.active && (
          <div className="mt-5">
            <div className="flex justify-between text-[11px] text-muted mb-2">
              <span>{t('dashboard.bots.used_label')}</span><span className="tabular-nums" dir="ltr">{Math.round(row.used * 100)}%</span>
            </div>
            <PeriodBar used={row.used} label={t('dashboard.bots.used_label')} />
          </div>
        )}

        <dl className="mt-6">
          {info.plan && <Detail label={t('dashboard.bots.plan')}>{info.plan}</Detail>}
          <Detail label={t('dashboard.bots.start')}>{date(row.start, lang)}</Detail>
          <Detail label={row.active ? t('dashboard.bots.end') : t('dashboard.bots.ended')}>{date(row.end, lang)}</Detail>
          {row.totalDays && <Detail label={t('dashboard.bots.period')}>{row.totalDays} {t('dashboard.common.days', { count: row.totalDays })}</Detail>}
          {row.original != null && row.discount > 0 && <Detail label={t('dashboard.bots.original')} ltr>{money(row.original)}</Detail>}
          {row.discount > 0 && <Detail label={t('dashboard.bots.discount')} ltr>−{money(row.discount)}</Detail>}
          {row.paid != null && <Detail label={t('dashboard.bots.paid')} ltr><span className="text-lavender font-medium">{money(row.paid)}</span></Detail>}
        </dl>

        <h4 className="mt-7 mb-3 text-sm font-medium text-ink">{t('dashboard.bots.related_orders')}</h4>
        {orders.loading ? <LoadingBlock rows={1} />
          : related.length === 0 ? <p className="text-xs text-muted">{t('dashboard.bots.no_related')}</p> : (
          <ul className="flex flex-col gap-2">
            {related.map(o => (
              <li key={o.id}>
                <Link to={`/dashboard/orders/${o.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-card/60 px-3.5 py-3 hover:border-lavender/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                  <span className="flex-1 min-w-0">
                    <span className="block font-mono text-[11px] text-muted truncate" dir="ltr">{o.order_number}</span>
                    <span className="block text-xs text-ink/80 mt-0.5">{date(orderDate(o), lang)}</span>
                  </span>
                  <span className="text-sm text-ink tabular-nums" dir="ltr">{money(o.price)}</span>
                  <StatusPill status={String(o.payment_status)} />
                  <Icon name="chevron" size={14} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
