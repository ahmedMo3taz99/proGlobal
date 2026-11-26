import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { findPackage, useCatalog, type Catalog } from '../../lib/catalog';
import { date, localized, money } from '../../lib/format';
import { isPaid } from '../../lib/store';
import type { Lang, PackageOrder, SubscriptionsResponse } from '../../lib/types';
import { Alert, Button, Card, Eyebrow, FadeIn, PageShell, Spinner, StatusPill } from '../../components/store/ui';
import { PillButton } from '../../components/ui';

interface SubRow { key: string; packageId: number | null; start: string | null; end: string | null; active: boolean; fallbackName: string }

function subRows(res: SubscriptionsResponse | null, lang: Lang): SubRow[] {
  if (!res) return [];
  // Paid package orders activate rows in user_packages ("legacy_subscriptions") —
  // the source of truth for "my bots" (contract §6). package_subscriptions rows
  // are only shown for packages that have no legacy row, to avoid duplicates.
  const legacy = (res.legacy_subscriptions ?? []).map(s => ({
    key: `l${s.id}`, packageId: s.package_id ?? s.package?.id ?? null, start: s.start_at, end: s.expire_at,
    active: !!s.is_active, fallbackName: localized(s.package?.category?.name, lang),
  }));
  const covered = new Set<number | null>(legacy.map(l => l.packageId));
  const modern = (res.subscriptions ?? []).filter(s => !covered.has(s.package?.id ?? null)).map(s => ({
    key: `s${s.id}`, packageId: s.package?.id ?? null, start: s.start_date ?? null, end: s.end_date ?? null,
    active: !!s.is_active, fallbackName: localized(s.package?.category?.name, lang),
  }));
  return [...legacy, ...modern].sort((a, b) => Number(b.active) - Number(a.active) || String(b.end).localeCompare(String(a.end)));
}

function describe(bots: Catalog | null, packageId: number | null | undefined, t: (k: string, o?: Record<string, unknown>) => string, lang: Lang) {
  const hit = bots && packageId ? findPackage(bots, packageId) : null;
  if (!hit) return null;
  const p = hit.bot.product;
  return {
    name: lang === 'ar' ? p.nameAr : p.nameEn,
    plan: hit.plan.key ? t(`pricing.${hit.plan.key}`) : t('pricing.months', { count: hit.plan.months ?? 1 }),
    slug: p.slug,
  };
}

export default function AccountPage() {
  const { t, i18n } = useTranslation();
  const lang: Lang = i18n.language === 'ar' ? 'ar' : 'en';
  const navigate = useNavigate();
  const { user, setUser, signOut } = useAuth();
  const catalog = useCatalog();
  const bots = catalog.status === 'ready' ? catalog.bots : null;

  const [subs, setSubs] = useState<SubscriptionsResponse | null>(null);
  const [orders, setOrders] = useState<PackageOrder[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [leaving, setLeaving] = useState(false);


  useEffect(() => {
    let alive = true;
    Promise.allSettled([api.profile(), api.subscriptions(), api.orders()]).then(([p, s, o]) => {
      if (!alive) return;
      if (p.status === 'fulfilled' && p.value?.user) setUser(p.value.user);
      if (s.status === 'fulfilled') setSubs(s.value);
      if (o.status === 'fulfilled') setOrders(o.value?.package_orders?.items ?? []);
      const failed = [p, s, o].find(r => r.status === 'rejected') as PromiseRejectedResult | undefined;
      if (failed) setError(failed.reason instanceof ApiError ? failed.reason.message : t('common.err_generic'));
      setLoading(false);
    });
    return () => { alive = false; };
  }, [setUser, t]);

  const rows = useMemo(() => subRows(subs, lang), [subs, lang]);
  const active = rows.filter(r => r.active);
  const past = rows.filter(r => !r.active);

  const logout = async () => {
    setLeaving(true);
    // Leave the protected page first so RequireAuth doesn't bounce to /login.
    navigate('/', { replace: true });
    await signOut();
  };

  return (
    <PageShell width="max-w-6xl">
      {/* Profile header */}
      <FadeIn>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8 mb-14">
          <div className="flex items-center gap-5 min-w-0">
            <span className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-light via-lavender to-primary p-px shrink-0" aria-hidden="true">
              <span className="w-full h-full rounded-full bg-card flex items-center justify-center text-2xl sm:text-3xl font-medium text-ink">
                {(user?.name?.trim()?.[0] ?? '•').toUpperCase()}
              </span>
            </span>
            <div className="min-w-0">
              <Eyebrow>{t('account.eyebrow')}</Eyebrow>
              <h1 className="pg-display text-3xl sm:text-4xl lg:text-5xl text-ink truncate">
                {user?.name ? t('account.hello', { name: user.name.split(' ')[0] }) : t('nav.account')}
              </h1>
              <p className="text-xs sm:text-sm text-muted mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {user?.email && !user.email.endsWith('@guest.temp') && <span dir="ltr">{user.email}</span>}
                {user?.phone && <span dir="ltr">{user.phone}</span>}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <PillButton to="/bots" variant="outline">{t('account.browse')}</PillButton>
            <Button variant="ghost" onClick={logout} loading={leaving}>{t('account.logout')}</Button>
          </div>
        </div>
      </FadeIn>

      {error && <div className="mb-8"><Alert>{error}</Alert></div>}

      {loading ? (
        <div className="flex items-center justify-center gap-3 py-24 text-sm text-muted" role="status">
          <Spinner className="text-lavender" size={20} /> {t('account.loading')}
        </div>
      ) : (
        <>
          {/* Active subscriptions */}
          <FadeIn delay={0.05}>
            <h2 className="text-xl sm:text-2xl font-medium text-ink mb-6 flex items-center gap-3">
              {t('account.active_bots')}
              <span className="min-w-[1.75rem] h-7 px-2 rounded-full bg-primary text-white text-xs font-medium tabular-nums inline-flex items-center justify-center">{active.length}</span>
            </h2>
            {active.length === 0 ? (
              <Card plain className="px-6 py-12 text-center mb-16 pg-violet-wash">
                <p className="text-sm text-muted mb-6">{t('account.no_active')}</p>
                <PillButton to="/bots" variant="light" arrow>{t('account.explore')}</PillButton>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 mb-16">
                {active.map(r => <SubscriptionCard key={r.key} row={r} bots={bots} lang={lang} />)}
              </div>
            )}
          </FadeIn>

          {/* Orders */}
          <FadeIn delay={0.1}>
            <h2 className="text-xl sm:text-2xl font-medium text-ink mb-6">{t('account.orders')}</h2>
            {!orders || orders.length === 0 ? (
              <Card plain className="p-8 text-center text-sm text-muted">{t('account.no_orders')}</Card>
            ) : (
              <Card plain className="overflow-hidden">
                <ul className="divide-y divide-white/[0.08]">
                  {orders.map(o => {
                    const d = describe(bots, o.package?.id, t, lang);
                    const paid = isPaid(o.payment_status);
                    return (
                      <li key={o.id} className="grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-white/[0.02]">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-ink truncate">
                            {d ? <>{d.name} <span className="text-muted font-normal">· {d.plan}</span></> : (o.package?.name || localized(o.package?.category?.name, lang) || t('account.order'))}
                          </p>
                          <p className="font-mono text-[11px] text-muted/70 mt-0.5 truncate" dir="ltr">{o.order_number}</p>
                        </div>
                        <p className="text-xs text-muted hidden sm:block">{date(o.created_at ?? o.date, lang)}</p>
                        <p className="text-sm font-medium text-ink text-end" dir="ltr">{money(o.price)}</p>
                        <div className="flex items-center gap-3 justify-end col-span-2 sm:col-span-1">
                          <span className="sm:hidden text-[11px] text-muted me-auto">{date(o.created_at ?? o.date, lang)}</span>
                          <StatusPill status={String(o.payment_status)} />
                          {paid
                            ? <Link to={`/account/orders/${o.id}/invoice`} className="text-xs text-lavender hover:text-ink transition-colors whitespace-nowrap rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">{t('account.invoice')}</Link>
                            : <span className="w-[42px]" aria-hidden="true" />}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </FadeIn>

          {past.length > 0 && (
            <FadeIn delay={0.15}>
              <h2 className="text-xl sm:text-2xl font-medium text-ink/70 mt-16 mb-6">{t('account.expired')}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {past.map(r => <SubscriptionCard key={r.key} row={r} bots={bots} lang={lang} />)}
              </div>
            </FadeIn>
          )}
        </>
      )}
    </PageShell>
  );
}

function SubscriptionCard({ row, bots, lang }: { row: SubRow; bots: Catalog | null; lang: Lang }) {
  const { t } = useTranslation();
  const d = describe(bots, row.packageId, t, lang);
  const start = row.start ? new Date(row.start.replace(' ', 'T')).getTime() : NaN;
  const end = row.end ? new Date(row.end.replace(' ', 'T')).getTime() : NaN;
  const span = end - start;
  const pct = Number.isFinite(span) && span > 0 ? Math.min(100, Math.max(0, ((Date.now() - start) / span) * 100)) : 0;
  const daysLeft = Number.isFinite(end) ? Math.max(0, Math.ceil((end - Date.now()) / 86_400_000)) : null;

  return (
    <Card plain={!row.active} className={`p-6 ${row.active ? '' : 'opacity-70'}`}>
      <div className="flex items-start justify-between gap-3 mb-6">
        <div className="min-w-0">
          <h3 className="text-lg font-medium text-ink leading-tight truncate">{d?.name ?? (row.fallbackName || t('account.subscription'))}</h3>
          {d && <p className="text-xs text-lavender mt-1">{d.plan}</p>}
        </div>
        <StatusPill status={row.active ? 'active' : 'expired'} />
      </div>
      {row.active && daysLeft !== null && (
        <p className="mb-5 text-2xl font-medium text-lavender tabular-nums">{t('account.days_left', { count: daysLeft })}</p>
      )}
      <dl className="grid grid-cols-2 gap-3 mb-5">
        <div><dt className="text-[11px] text-muted">{t('account.started')}</dt><dd className="text-sm text-ink/90 mt-0.5">{date(row.start, lang)}</dd></div>
        <div><dt className="text-[11px] text-muted">{t('account.expires')}</dt><dd className="text-sm text-ink/90 mt-0.5">{date(row.end, lang)}</dd></div>
      </dl>
      {row.active && (
        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={t('account.period_used')}>
          <div className="h-full rounded-full bg-gradient-to-r from-primary to-lavender rtl:bg-gradient-to-l" style={{ width: `${pct}%` }} />
        </div>
      )}
      {d && !row.active && (
        <Link to={`/bots/${d.slug}`} className="inline-flex items-center gap-1.5 text-xs font-medium text-lavender hover:text-ink transition-colors">{t('account.renew')}</Link>
      )}
    </Card>
  );
}
