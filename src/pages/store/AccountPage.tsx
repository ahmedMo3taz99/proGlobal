import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { findPackage, useCatalog, type Catalog } from '../../lib/catalog';
import { date, localized, money } from '../../lib/format';
import type { Lang, PackageOrder, SubscriptionsResponse } from '../../lib/types';
import { Alert, Button, Card, Eyebrow, FadeIn, PageShell, Spinner, StatusPill } from '../../components/store/ui';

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
    accent: p.accentColor,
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

  useEffect(() => { window.scrollTo(0, 0); }, []);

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
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
          <div className="flex items-center gap-5 min-w-0">
            <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-[#9333EA]/30 to-[#00E5FF]/10 border border-[#9333EA]/30 flex items-center justify-center font-display font-extrabold text-2xl sm:text-3xl text-[#F0F0FF] shrink-0" aria-hidden="true">
              {(user?.name?.trim()?.[0] ?? '•').toUpperCase()}
            </span>
            <div className="min-w-0">
              <Eyebrow>{t('account.eyebrow')}</Eyebrow>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#F0F0FF] tracking-[-0.03em] rtl:tracking-normal leading-tight truncate">
                {user?.name ? t('account.hello', { name: user.name.split(' ')[0] }) : t('nav.account')}
              </h1>
              <p className="font-body text-xs sm:text-sm text-[#F0F0FF]/45 mt-1 flex flex-wrap gap-x-4 gap-y-1">
                {user?.email && !user.email.endsWith('@guest.temp') && <span dir="ltr">{user.email}</span>}
                {user?.phone && <span dir="ltr">{user.phone}</span>}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Link to="/bots" className="inline-flex items-center justify-center rounded-xl border border-[#1A1A2E] text-[#F0F0FF]/70 font-body font-bold text-sm px-5 py-3 hover:border-[#9333EA]/50 hover:text-[#F0F0FF] transition-colors">
              {t('account.browse')}
            </Link>
            <Button variant="ghost" onClick={logout} loading={leaving}>{t('account.logout')}</Button>
          </div>
        </div>
      </FadeIn>

      {error && <div className="mb-8"><Alert>{error}</Alert></div>}

      {loading ? (
        <div className="flex items-center justify-center gap-3 py-24 font-body text-sm text-[#F0F0FF]/50" role="status">
          <Spinner className="text-[#9333EA]" size={20} /> {t('account.loading')}
        </div>
      ) : (
        <>
          {/* Active subscriptions */}
          <FadeIn delay={0.05}>
            <h2 className="font-display font-bold text-xl text-[#F0F0FF] mb-5 flex items-center gap-3">
              {t('account.active_bots')}
              <span className="font-mono text-[11px] text-[#00E5FF] border border-[#00E5FF]/30 rounded-full px-2 py-0.5">{active.length}</span>
            </h2>
            {active.length === 0 ? (
              <Card className="p-8 text-center mb-14">
                <p className="font-body text-sm text-[#F0F0FF]/50 mb-5">{t('account.no_active')}</p>
                <Link to="/bots" className="inline-flex bg-[#9333EA] text-[#030303] font-body font-bold text-sm px-6 py-3 rounded-full hover:bg-[#F0F0FF] transition-colors">{t('account.explore')}</Link>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 mb-14">
                {active.map(r => <SubscriptionCard key={r.key} row={r} bots={bots} lang={lang} />)}
              </div>
            )}
          </FadeIn>

          {/* Orders */}
          <FadeIn delay={0.1}>
            <h2 className="font-display font-bold text-xl text-[#F0F0FF] mb-5">{t('account.orders')}</h2>
            {!orders || orders.length === 0 ? (
              <Card className="p-8 text-center font-body text-sm text-[#F0F0FF]/50">{t('account.no_orders')}</Card>
            ) : (
              <Card className="overflow-hidden">
                <ul className="divide-y divide-[#1A1A2E]">
                  {orders.map(o => {
                    const d = describe(bots, o.package?.id, t, lang);
                    const paid = ['completed', 'success'].includes(String(o.payment_status).toLowerCase());
                    return (
                      <li key={o.id} className="grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-2 px-5 py-4">
                        <div className="min-w-0">
                          <p className="font-body font-semibold text-sm text-[#F0F0FF] truncate">
                            {d ? <><span style={{ color: d.accent }}>{d.name}</span> <span className="text-[#F0F0FF]/50 font-normal">· {d.plan}</span></> : (o.package?.name || localized(o.package?.category?.name, lang) || t('account.order'))}
                          </p>
                          <p className="font-mono text-[10px] text-[#F0F0FF]/35 mt-0.5 truncate" dir="ltr">{o.order_number}</p>
                        </div>
                        <p className="font-body text-xs text-[#F0F0FF]/45 hidden sm:block">{date(o.created_at ?? o.date, lang)}</p>
                        <p className="font-display font-bold text-sm text-[#F0F0FF] text-end" dir="ltr">{money(o.price)}</p>
                        <div className="flex items-center gap-3 justify-end col-span-2 sm:col-span-1">
                          <span className="sm:hidden font-body text-[11px] text-[#F0F0FF]/40 me-auto">{date(o.created_at ?? o.date, lang)}</span>
                          <StatusPill status={String(o.payment_status)} />
                          {paid
                            ? <Link to={`/account/orders/${o.id}/invoice`} className="font-body text-xs text-[#C084FC] hover:text-[#F0F0FF] transition-colors whitespace-nowrap">{t('account.invoice')}</Link>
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
              <h2 className="font-display font-bold text-xl text-[#F0F0FF]/70 mt-14 mb-5">{t('account.expired')}</h2>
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
  const accent = d?.accent ?? '#9333EA';
  const start = row.start ? new Date(row.start.replace(' ', 'T')).getTime() : NaN;
  const end = row.end ? new Date(row.end.replace(' ', 'T')).getTime() : NaN;
  const span = end - start;
  const pct = Number.isFinite(span) && span > 0 ? Math.min(100, Math.max(0, ((Date.now() - start) / span) * 100)) : 0;
  const daysLeft = Number.isFinite(end) ? Math.max(0, Math.ceil((end - Date.now()) / 86_400_000)) : null;

  return (
    <Card className={`p-6 relative overflow-hidden ${row.active ? '' : 'opacity-60'}`} style={{ borderColor: accent + (row.active ? '40' : '20') }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: `linear-gradient(160deg, ${accent}10 0%, transparent 50%)` }} aria-hidden="true" />
      <div className="relative">
        <div className="flex items-start justify-between gap-3 mb-5">
          <div className="min-w-0">
            <h3 className="font-display font-extrabold text-lg text-[#F0F0FF] leading-tight truncate">{d?.name ?? (row.fallbackName || t('account.subscription'))}</h3>
            {d && <p className="font-body text-xs font-medium mt-0.5" style={{ color: accent }}>{d.plan}</p>}
          </div>
          <StatusPill status={row.active ? 'active' : 'expired'} />
        </div>
        <dl className="grid grid-cols-2 gap-3 font-body mb-4">
          <div><dt className="text-[9px] text-[#F0F0FF]/35 uppercase tracking-wider rtl:tracking-normal">{t('account.started')}</dt><dd className="text-sm text-[#F0F0FF]/80">{date(row.start, lang)}</dd></div>
          <div><dt className="text-[9px] text-[#F0F0FF]/35 uppercase tracking-wider rtl:tracking-normal">{t('account.expires')}</dt><dd className="text-sm text-[#F0F0FF]/80">{date(row.end, lang)}</dd></div>
        </dl>
        {row.active && (
          <>
            <div className="h-1 rounded-full bg-[#1A1A2E] overflow-hidden" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={t('account.period_used')}>
              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${accent}, ${accent}AA)` }} />
            </div>
            {daysLeft !== null && <p className="font-mono text-[10px] text-[#F0F0FF]/40 mt-2">{t('account.days_left', { count: daysLeft })}</p>}
          </>
        )}
        {d && !row.active && (
          <Link to={`/bots/${d.slug}`} className="inline-block mt-1 font-body text-xs font-semibold hover:text-[#F0F0FF] transition-colors" style={{ color: accent }}>{t('account.renew')}</Link>
        )}
      </div>
    </Card>
  );
}
