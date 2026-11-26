import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { useCatalog } from '../../lib/catalog';
import { date, localized, ltr, money } from '../../lib/format';
import type { Lang } from '../../lib/types';
import { StatusPill } from '../../components/store/ui';
import { PillButton } from '../../components/ui';
import { Icon, type IconName } from './icons';
import {
  describePackage, orderDate, orderInfo, orderTotals, relativeTime, subRows,
  useNotifications, useOrders, useProfile, useSubscriptions,
} from './model';
import { errorMessage } from '../../lib/accountCache';
import { Avatar, BrowseCta, DaysRing, EmptyState, ErrorState, Kpi, LoadingBlock, NotificationIcon, Panel, PanelLink, Skeleton } from './parts';
import SubscriptionCard, { SubscriptionCardSkeleton } from './SubscriptionCard';

const WHATSAPP = (import.meta.env.VITE_WHATSAPP ?? '').replace(/[^0-9]/g, '');

export default function OverviewPage() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const { user } = useAuth();
  const profile = useProfile();
  const subs = useSubscriptions();
  const orders = useOrders();
  const notes = useNotifications();
  const catalog = useCatalog();
  const bots = catalog.status === 'ready' ? catalog.bots : null;

  const me = profile.data ?? user;
  const rows = subRows(subs.data);
  const active = rows.filter(r => r.active);
  const nearest = active.length ? active.reduce((a, b) => ((a.daysLeft ?? 1e9) <= (b.daysLeft ?? 1e9) ? a : b)) : null;
  const nearestInfo = nearest ? describePackage(bots, nearest.packageId, nearest.categoryName, nearest.time, t, lang) : null;
  const totals = orderTotals(orders.data);
  const firstName = me?.name?.trim().split(/\s+/)[0];

  const quick: { to?: string; href?: string; icon: IconName; title: string; sub: string }[] = [
    { to: '/bots', icon: 'bot', title: t('dashboard.overview.qa_browse'), sub: t('dashboard.overview.qa_browse_sub') },
    WHATSAPP
      ? { href: `https://wa.me/${WHATSAPP}`, icon: 'whatsapp', title: t('dashboard.overview.qa_support'), sub: t('dashboard.overview.qa_support_sub') }
      : { to: '/dashboard/support', icon: 'support', title: t('dashboard.overview.qa_help'), sub: t('dashboard.overview.qa_help_sub') },
    { to: '/dashboard/orders', icon: 'receipt', title: t('dashboard.overview.qa_invoices'), sub: t('dashboard.overview.qa_invoices_sub') },
    { to: '/dashboard/profile', icon: 'user', title: t('dashboard.overview.qa_profile'), sub: t('dashboard.overview.qa_profile_sub') },
  ];

  return (
    <div className="flex flex-col gap-6 lg:gap-7">
      {/* Greeting */}
      <section className="pg-glow-card overflow-hidden pg-rise" aria-labelledby="dash-hello">
        <div className="absolute inset-0 pg-violet-wash opacity-90" aria-hidden="true" />
        <div className="absolute -bottom-24 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-[140%] h-40 rounded-[50%] border-t border-lavender/40 shadow-[0_-18px_60px_-12px_rgba(165,124,251,0.55)]" aria-hidden="true" />
        <div className="relative flex flex-col xl:flex-row xl:items-center justify-between gap-6 p-5 sm:p-7 lg:p-8">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0 flex-1">
            <Avatar name={me?.name} src={me?.avatar} size={64} className="sm:!w-[76px] sm:!h-[76px]" />
            <div className="min-w-0">
              <p className="text-xs text-lavender uppercase tracking-[0.18em] rtl:tracking-normal mb-1.5">{t('dashboard.overview.eyebrow')}</p>
              <h1 id="dash-hello" className="pg-display text-2xl sm:text-3xl lg:text-[2.4rem] text-ink break-words [overflow-wrap:anywhere]">
                {firstName ? t('dashboard.overview.hello', { name: firstName }) : t('dashboard.overview.hello_anon')}
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-muted flex flex-wrap gap-x-4 gap-y-1">
                {profile.data?.created_at && <span className="inline-flex items-center gap-1.5"><Icon name="calendar" size={14} />{t('dashboard.overview.member_since', { date: date(profile.data.created_at, lang) })}</span>}
                {!profile.data?.created_at && <span>{t('dashboard.overview.sub')}</span>}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <PillButton to="/bots" variant="light" arrow>{t('dashboard.common.browse_bots')}</PillButton>
            <PillButton to="/dashboard/support" variant="ghost">{t('dashboard.nav.support')}</PillButton>
          </div>
        </div>
      </section>

      {/* KPIs */}
      <section aria-label={t('dashboard.nav.overview')} className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 pg-enter-stagger">
        {subs.loading || orders.loading ? (
          Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="pg-glow-card p-5 flex flex-col gap-3" aria-hidden="true">
              <Skeleton className="h-3 w-1/2" /><Skeleton className="h-8 w-1/3" /><Skeleton className="h-2.5 w-2/3" />
            </div>
          ))
        ) : (
          <>
            <Kpi icon="bot" label={t('dashboard.overview.kpi_active')} value={subs.error ? '—' : active.length} accent={active.length > 0}
              hint={active.length ? t('dashboard.overview.kpi_active_hint', { total: rows.length }) : t('dashboard.overview.kpi_active_hint_zero')} />
            <Kpi icon="clock" label={t('dashboard.overview.kpi_nearest')}
              value={nearest ? nearest.daysLeft ?? '—' : '—'}
              hint={nearest ? t('dashboard.overview.kpi_nearest_hint', { name: ltr(nearestInfo?.name || t('dashboard.bots.subscription')), date: date(nearest.end, lang) }) : t('dashboard.overview.kpi_nearest_none')}>
              {nearest && <span className="text-xs text-muted pb-0.5">{t('dashboard.common.days', { count: nearest.daysLeft ?? 0 })}</span>}
            </Kpi>
            <Kpi icon="receipt" label={t('dashboard.overview.kpi_orders')} value={orders.error ? '—' : totals.count}
              hint={t('dashboard.overview.kpi_orders_hint', { count: totals.paidCount })} />
            <Kpi icon="wallet" label={t('dashboard.overview.kpi_spent')} value={orders.error ? '—' : money(totals.spent)}
              hint={t('dashboard.overview.kpi_spent_hint')} />
          </>
        )}
      </section>

      {nearest && nearest.daysLeft !== null && nearest.daysLeft <= 14 && nearestInfo?.slug && (
        <aside className="pg-glow-card pg-glow-card--solid p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4" aria-label={t('dashboard.overview.kpi_nearest')}>
          <DaysRing remaining={nearest.daysLeft} total={nearest.totalDays} size={64} label={t('dashboard.common.days_left', { count: nearest.daysLeft })} />
          <div className="flex-1 min-w-0">
            <p className="text-base font-medium text-white"><bdi>{nearestInfo.name}</bdi> — {t('dashboard.common.days_left', { count: nearest.daysLeft })}</p>
            <p className="text-sm text-white/80 mt-1">{nearestInfo.plan ? `${nearestInfo.plan} · ` : ''}{t('dashboard.bots.end')} {date(nearest.end, lang)}</p>
          </div>
          <PillButton to={`/bots/${nearestInfo.slug}#plans`} variant="light" arrow>{t('dashboard.bots.renew_cta')}</PillButton>
        </aside>
      )}

      {/* Active subscriptions */}
      <section aria-labelledby="dash-active">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 id="dash-active" className="text-lg font-medium text-ink flex items-center gap-2.5">
            {t('dashboard.overview.active_subs')}
            {!subs.loading && !subs.error && <span className="min-w-[1.6rem] h-6 px-2 rounded-full bg-primary/20 text-lavender text-xs font-medium tabular-nums inline-flex items-center justify-center">{active.length}</span>}
          </h2>
          {rows.length > 0 && <PanelLink to="/dashboard/bots">{t('dashboard.common.view_all')}</PanelLink>}
        </div>
        {subs.loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"><SubscriptionCardSkeleton /><SubscriptionCardSkeleton /></div>
        ) : subs.error ? (
          <Panel><ErrorState message={errorMessage(subs.error, '')} onRetry={subs.reload} compact /></Panel>
        ) : active.length === 0 ? (
          <Panel><EmptyState icon="bot" title={t('dashboard.overview.no_active_title')} body={t('dashboard.overview.no_active_body')} action={<BrowseCta />} /></Panel>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pg-enter-stagger">
            {active.map(r => <SubscriptionCard key={r.key} row={r} bots={bots} detailsHref={`/dashboard/bots?sub=${r.key}`} />)}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-6">
        {/* Latest orders */}
        <Panel title={t('dashboard.overview.latest_orders')} action={orders.data?.length ? <PanelLink to="/dashboard/orders">{t('dashboard.common.view_all')}</PanelLink> : undefined}
          bodyClass="px-2 sm:px-3 pb-3 pt-3">
          {orders.loading ? <LoadingBlock rows={3} className="p-3" />
            : orders.error ? <ErrorState message={errorMessage(orders.error, '')} onRetry={orders.reload} compact />
            : !orders.data?.length ? <EmptyState icon="receipt" title={t('dashboard.overview.no_orders')} compact action={<BrowseCta />} />
            : (
              <ul>
                {orders.data.slice(0, 4).map(o => {
                  const info = orderInfo(bots, o, t, lang);
                  return (
                    <li key={o.id}>
                      <Link to={`/dashboard/orders/${o.id}`} className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-white/[0.03] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                        <span className="w-10 h-10 rounded-xl bg-primary/12 border border-primary/25 text-lavender flex items-center justify-center shrink-0"><Icon name="receipt" size={18} /></span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm text-ink truncate"><bdi>{info.name || o.package?.name || t('account.order')}</bdi>{info.plan && <span className="text-muted"> · <bdi>{info.plan}</bdi></span>}</span>
                          <span className="block text-[11px] text-muted mt-0.5">{date(orderDate(o), lang)}</span>
                        </span>
                        <span className="flex flex-col items-end gap-1 shrink-0">
                          <span className="text-sm font-medium text-ink tabular-nums" dir="ltr">{money(o.price)}</span>
                          <StatusPill status={String(o.payment_status)} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
        </Panel>

        {/* Latest notifications */}
        <Panel title={t('dashboard.overview.latest_notifications')} action={notes.data?.items.length ? <PanelLink to="/dashboard/notifications">{t('dashboard.common.view_all')}</PanelLink> : undefined}
          bodyClass="px-2 sm:px-3 pb-3 pt-3">
          {notes.loading ? <LoadingBlock rows={3} className="p-3" />
            : notes.error ? <ErrorState message={errorMessage(notes.error, '')} onRetry={notes.reload} compact />
            : !notes.data?.items.length ? <EmptyState icon="bell" title={t('dashboard.overview.no_notifications')} compact />
            : (
              <ul>
                {notes.data.items.slice(0, 4).map(n => (
                  <li key={n.id}>
                    <Link to="/dashboard/notifications" className="flex items-start gap-3 rounded-xl px-3 py-3 hover:bg-white/[0.03] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
                      <NotificationIcon kind={n.notification_type} />
                      <span className="flex-1 min-w-0">
                        <span className={`block text-sm truncate ${n.read ? 'text-ink/75' : 'text-ink font-medium'}`}>{localized(n.title, lang)}</span>
                        <span className="block text-[11px] text-muted mt-0.5">{relativeTime(n.created_at, lang)}</span>
                      </span>
                      {!n.read && <span className="mt-1.5 w-2 h-2 rounded-full bg-lavender shadow-[0_0_8px_rgba(165,124,251,0.9)] shrink-0"><span className="sr-only">{t('dashboard.notifications.unread')}</span></span>}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
        </Panel>
      </div>

      {/* Quick actions */}
      <section aria-labelledby="dash-quick">
        <h2 id="dash-quick" className="text-lg font-medium text-ink mb-4">{t('dashboard.overview.quick_actions')}</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {quick.map(q => {
            const inner = (
              <>
                <span className="w-11 h-11 rounded-2xl bg-primary/15 text-lavender flex items-center justify-center shrink-0 transition-transform duration-500 ease-out group-hover:scale-105"><Icon name={q.icon} size={20} /></span>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-ink">{q.title}</span>
                  <span className="block text-xs text-muted mt-0.5 truncate">{q.sub}</span>
                </span>
                <Icon name={q.href ? 'external' : 'chevron'} size={16} className="text-muted group-hover:text-lavender transition-colors" />
              </>
            );
            const cls = 'group pg-glow-card pg-glow-card--lift flex items-center gap-3.5 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60';
            return (
              <li key={q.title}>
                {q.href
                  ? <a href={q.href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a>
                  : <Link to={q.to!} className={cls}>{inner}</Link>}
              </li>
            );
          })}
        </ul>
      </section>

    </div>
  );
}
