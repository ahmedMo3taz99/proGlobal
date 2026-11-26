// App shell for /dashboard: collapsible sidebar (desktop), top bar with title,
// language, notifications and the avatar menu, and a bottom tab bar + "More"
// sheet on mobile. Standalone: no site header or footer.
import { Suspense, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import LangToggle from '../../components/LangToggle';
import { Beams } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { Icon, type IconName } from './icons';
import { Avatar, LoadingBlock } from './parts';
import { useFiles, useProfile, useUnread } from './model';

interface NavItem { to: string; key: string; icon: IconName; end?: boolean; badge?: number }

const COLLAPSE_KEY = 'pg_dash_collapsed';

function useNavItems(): NavItem[] {
  const unread = useUnread().data ?? 0;
  const files = useFiles().data;
  const items: NavItem[] = [
    { to: '/dashboard', key: 'overview', icon: 'overview', end: true },
    { to: '/dashboard/bots', key: 'bots', icon: 'bot' },
    { to: '/dashboard/orders', key: 'orders', icon: 'receipt' },
    { to: '/dashboard/notifications', key: 'notifications', icon: 'bell', badge: unread },
    { to: '/dashboard/profile', key: 'profile', icon: 'user' },
  ];
  // Files only appear when the account actually has some.
  if (files && files.length > 0) items.push({ to: '/dashboard/files', key: 'files', icon: 'folder' });
  items.push({ to: '/dashboard/support', key: 'support', icon: 'support' });
  return items;
}

function titleKey(pathname: string): string {
  const seg = pathname.replace(/^\/dashboard\/?/, '').split('/');
  if (seg[0] === 'orders' && seg[1]) return seg[2] === 'invoice' ? 'account.invoice' : 'dashboard.orders.detail_title';
  return `dashboard.nav.${seg[0] || 'overview'}`;
}

function Badge({ n, className = '' }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={`min-w-[1.15rem] h-[1.15rem] px-1 rounded-full bg-primary text-white text-[10px] font-medium tabular-nums inline-flex items-center justify-center shadow-[0_0_12px_rgba(125,36,241,0.7)] ${className}`} aria-hidden="true">
      {n > 99 ? '99+' : n}
    </span>
  );
}

function BrandMark({ compact }: { compact?: boolean }) {
  return (
    <Link to="/dashboard" aria-label="Pro Global Solutions" dir="ltr"
      className="inline-flex items-center gap-2.5 leading-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
        <defs>
          <linearGradient id="pg-dash-logo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F1EBFE" /><stop offset="55%" stopColor="#A57CFB" /><stop offset="100%" stopColor="#7D24F1" />
          </linearGradient>
        </defs>
        <circle cx="16" cy="16" r="15" fill="none" stroke="url(#pg-dash-logo)" strokeWidth="1.5" />
        <path d="M5 20.5C8 15.5 12 13 16 13s8 2.5 11 7.5" fill="none" stroke="#F1EBFE" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="16" cy="13" r="2.2" fill="#A57CFB" />
      </svg>
      {!compact && (
        <span className="flex flex-col min-w-0">
          <span className="font-medium text-[15px] text-ink tracking-tight whitespace-nowrap">Pro Global Solutions</span>
          <span className="text-[9px] text-muted/70 tracking-[0.28em] uppercase mt-1">Dashboard</span>
        </span>
      )}
    </Link>
  );
}

function useLogout() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  return async () => {
    // Leave the protected area first so RequireAuth doesn't bounce to /login.
    navigate('/', { replace: true });
    await signOut();
  };
}

// ---------------------------------------------------------------- sidebar

function Sidebar({ items, collapsed, onToggle }: { items: NavItem[]; collapsed: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const logout = useLogout();
  const itemCls = `pg-dash-nav-item group flex items-center gap-3 h-11 rounded-xl text-sm text-muted hover:text-ink hover:bg-white/[0.04] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60 ${collapsed ? 'justify-center px-0' : 'px-3'}`;
  return (
    <aside className={`pg-dash-sidebar hidden lg:flex fixed inset-y-0 start-0 z-40 flex-col border-e border-line ${collapsed ? 'w-[84px]' : 'w-[264px]'}`}
      aria-label={t('dashboard.nav.label')}>
      <div className={`h-[72px] flex items-center shrink-0 ${collapsed ? 'justify-center' : 'px-6'}`}>
        <BrandMark compact={collapsed} />
      </div>

      <nav className="flex-1 overflow-y-auto pg-no-scrollbar px-4 py-4" aria-label={t('dashboard.nav.label')}>
        <ul className="flex flex-col gap-1">
          {items.map(it => {
            const label = t(`dashboard.nav.${it.key}`);
            return (
              <li key={it.key}>
                <NavLink to={it.to} end={it.end} className={itemCls} title={collapsed ? label : undefined}
                  aria-label={it.badge ? `${label} — ${t('dashboard.topbar.unread', { count: it.badge })}` : collapsed ? label : undefined}>
                  <span className="relative">
                    <Icon name={it.icon} />
                    {collapsed && !!it.badge && <span className="absolute -top-1 -end-1.5 w-2 h-2 rounded-full bg-lavender shadow-[0_0_8px_rgba(165,124,251,0.9)]" aria-hidden="true" />}
                  </span>
                  {!collapsed && <span className="flex-1 truncate">{label}</span>}
                  {!collapsed && <Badge n={it.badge ?? 0} />}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="px-4 pb-5 pt-3 border-t border-line flex flex-col gap-1">
        <Link to="/" className={itemCls} title={collapsed ? t('dashboard.nav.back_to_site') : undefined} aria-label={collapsed ? t('dashboard.nav.back_to_site') : undefined}>
          <Icon name="back" />{!collapsed && <span className="truncate">{t('dashboard.nav.back_to_site')}</span>}
        </Link>
        <button type="button" onClick={logout} className={`${itemCls} hover:!text-danger cursor-pointer`}
          title={collapsed ? t('dashboard.nav.logout') : undefined} aria-label={collapsed ? t('dashboard.nav.logout') : undefined}>
          <Icon name="logout" />{!collapsed && <span className="truncate">{t('dashboard.nav.logout')}</span>}
        </button>
        <button type="button" onClick={onToggle} aria-pressed={collapsed}
          aria-label={collapsed ? t('dashboard.nav.expand') : t('dashboard.nav.collapse')}
          title={collapsed ? t('dashboard.nav.expand') : t('dashboard.nav.collapse')}
          className={`${itemCls} cursor-pointer`}>
          <Icon name="sidebar" className="rtl:-scale-x-100" />{!collapsed && <span className="truncate">{t('dashboard.nav.collapse')}</span>}
        </button>
      </div>
    </aside>
  );
}

// ---------------------------------------------------------------- top bar

function AvatarMenu() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const profile = useProfile().data;
  const me = profile ?? user;
  const logout = useLogout();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const loc = useLocation();

  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const first = wrap.current?.querySelector<HTMLElement>('[role="menuitem"]');
    first?.focus();
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const els = [...(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
      const i = els.indexOf(document.activeElement as HTMLElement);
      e.preventDefault();
      els[(i + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const item = 'flex items-center gap-3 w-full px-3 h-10 rounded-lg text-sm text-ink/85 hover:bg-white/[0.06] hover:text-ink focus:bg-white/[0.06] focus:outline-none transition-colors cursor-pointer';
  return (
    <div ref={wrap} className="relative">
      <button ref={btn} type="button" onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open} aria-controls={menuId}
        aria-label={t('dashboard.topbar.account_menu')}
        className="flex items-center gap-2 rounded-full p-0.5 sm:pe-3 border border-white/10 hover:border-lavender/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
        <Avatar name={me?.name} src={me?.avatar} size={32} />
        <span className="hidden sm:block text-xs font-medium text-ink/85 max-w-[9rem] truncate">{me?.name?.split(' ')[0]}</span>
      </button>
      {open && (
        <div id={menuId} role="menu" aria-label={t('dashboard.topbar.account_menu')}
          className="pg-dash-menu absolute end-0 top-full mt-2 w-64 rounded-2xl border border-line bg-surface/95 backdrop-blur-xl p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8),0_0_40px_-12px_rgba(125,36,241,0.4)] z-50">
          <div className="px-3 py-2.5 mb-1 border-b border-line">
            <p className="text-[11px] text-muted">{t('dashboard.topbar.signed_in_as')}</p>
            <p className="text-sm text-ink font-medium truncate">{me?.name}</p>
            {(me?.email || me?.phone) && <p className="text-xs text-muted truncate" dir="ltr">{me?.email && !me.email.endsWith('@guest.temp') ? me.email : me?.phone}</p>}
          </div>
          <Link role="menuitem" to="/dashboard/profile" className={item}><Icon name="user" size={18} />{t('dashboard.nav.profile')}</Link>
          <Link role="menuitem" to="/dashboard/support" className={item}><Icon name="support" size={18} />{t('dashboard.nav.support')}</Link>
          <Link role="menuitem" to="/" className={item}><Icon name="back" size={18} />{t('dashboard.nav.back_to_site')}</Link>
          <div className="my-1 border-t border-line" />
          <button role="menuitem" type="button" onClick={logout} className={`${item} hover:!text-danger focus:!text-danger`}><Icon name="logout" size={18} />{t('dashboard.nav.logout')}</button>
        </div>
      )}
    </div>
  );
}

function TopBar({ title }: { title: string }) {
  const { t } = useTranslation();
  const unread = useUnread().data ?? 0;
  return (
    <header className="pg-dash-topbar sticky top-0 z-30 border-b border-line">
      <div className="h-16 lg:h-[72px] flex items-center gap-3 px-4 sm:px-6 lg:px-10">
        <span className="lg:hidden"><BrandMark compact /></span>
        <p className="flex-1 min-w-0 text-[15px] sm:text-base font-medium text-ink truncate" aria-hidden="true">{title}</p>
        <div className="flex items-center gap-2 sm:gap-2.5">
          <LangToggle />
          <Link to="/dashboard/notifications"
            aria-label={unread ? `${t('dashboard.topbar.notifications')} — ${t('dashboard.topbar.unread', { count: unread })}` : t('dashboard.topbar.notifications')}
            className="relative w-9 h-9 rounded-full border border-white/10 flex items-center justify-center text-muted hover:text-ink hover:border-lavender/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
            <Icon name="bell" size={17} />
            <Badge n={unread} className="absolute -top-1 -end-1" />
          </Link>
          <AvatarMenu />
        </div>
      </div>
    </header>
  );
}

// ---------------------------------------------------------------- mobile

function MobileNav({ items }: { items: NavItem[] }) {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState(false);
  const loc = useLocation();
  const logout = useLogout();
  const primary = items.filter(i => ['overview', 'bots', 'orders', 'profile'].includes(i.key));
  const moreActive = !primary.some(i => (i.end ? loc.pathname === i.to : loc.pathname.startsWith(i.to)));
  const sheetRef = useRef<HTMLDivElement>(null);
  const moreBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => { setSheet(false); }, [loc.pathname]);
  useEffect(() => {
    if (!sheet) return;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    sheetRef.current?.querySelector<HTMLElement>('a,button')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false); };
    document.addEventListener('keydown', onKey);
    const btn = moreBtn.current;
    return () => { root.style.overflow = overflow; document.removeEventListener('keydown', onKey); btn?.focus(); };
  }, [sheet]);

  const tab = 'pg-dash-tab flex-1 flex flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-[10.5px] text-muted focus-visible:outline-none focus-visible:text-ink min-w-0';
  const iconBox = 'pg-dash-tab-icon relative w-12 h-7 rounded-full flex items-center justify-center transition-colors';
  const unread = items.find(i => i.key === 'notifications')?.badge ?? 0;

  return (
    <>
      <nav className="pg-dash-tabbar lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-line" aria-label={t('dashboard.nav.label')}>
        <ul className="flex">
          {primary.map(it => (
            <li key={it.key} className="flex-1 flex min-w-0">
              <NavLink to={it.to} end={it.end} className={tab}>
                <span className={iconBox}><Icon name={it.icon} size={20} /></span>
                <span className="truncate max-w-full px-0.5">{t(`dashboard.nav.${it.key === 'orders' ? 'orders_short' : it.key}`)}</span>
              </NavLink>
            </li>
          ))}
          <li className="flex-1 flex min-w-0">
            <button ref={moreBtn} type="button" onClick={() => setSheet(true)} aria-haspopup="dialog" aria-expanded={sheet}
              aria-current={moreActive ? 'page' : undefined} className={tab}>
              <span className={iconBox}>
                <Icon name="grid" size={20} />
                {!!unread && <span className="absolute top-0.5 end-2.5 w-2 h-2 rounded-full bg-lavender shadow-[0_0_8px_rgba(165,124,251,0.9)]" aria-hidden="true" />}
              </span>
              <span className="truncate">{t('dashboard.nav.more')}</span>
            </button>
          </li>
        </ul>
      </nav>

      {sheet && createPortal(
        <div className="lg:hidden fixed inset-0 z-[70]">
          <div className="absolute inset-0 bg-black/60 pg-fade-in" onClick={() => setSheet(false)} aria-hidden="true" />
          <div ref={sheetRef} role="dialog" aria-modal="true" aria-label={t('dashboard.nav.label')}
            className="pg-dash-sheet absolute inset-x-0 bottom-0 rounded-t-[28px] border-t border-line bg-surface px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] max-h-[85vh] overflow-y-auto">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" aria-hidden="true" />
            <ul className="grid grid-cols-3 gap-2.5">
              {items.map(it => (
                <li key={it.key}>
                  <NavLink to={it.to} end={it.end}
                    className="pg-dash-nav-item relative flex flex-col items-center justify-center gap-2 h-[88px] rounded-2xl border border-line bg-card/60 text-xs text-muted text-center px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60 [&[aria-current=page]]:before:hidden">
                    <Icon name={it.icon} size={22} />
                    <span className="leading-tight">{t(`dashboard.nav.${it.key}`)}</span>
                    {!!it.badge && <Badge n={it.badge} className="absolute top-2 end-2" />}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <Link to="/" className="pg-btn pg-btn--ghost pg-btn--md"><Icon name="back" size={16} />{t('dashboard.nav.back_to_site')}</Link>
              <button type="button" onClick={logout} className="pg-btn pg-btn--ghost pg-btn--md hover:!text-danger"><Icon name="logout" size={16} />{t('dashboard.nav.logout')}</button>
            </div>
            <button type="button" onClick={() => setSheet(false)} className="mt-3 w-full h-11 rounded-full text-sm text-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
              {t('dashboard.nav.close')}
            </button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

// ---------------------------------------------------------------- shell

export default function DashboardLayout({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const items = useNavItems();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; } });
  const toggle = () => setCollapsed(c => {
    try { localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1'); } catch { /* ignore */ }
    return !c;
  });
  const title = t(titleKey(pathname));
  useEffect(() => { document.title = `${title} · Pro Global Solutions`; }, [title]);
  // Give the site its own title back when leaving the dashboard.
  useEffect(() => () => { document.title = 'Pro Global Solutions'; }, []);

  return (
    <div className="min-h-screen bg-bg text-ink">
      <a href="#dash-main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:start-3 focus:z-[90] pg-btn pg-btn--light pg-btn--sm">{t('dashboard.skip')}</a>
      {/* Ambient light from the top, behind everything. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-[560px] overflow-hidden opacity-60 print:hidden" aria-hidden="true">
        <Beams />
      </div>

      <Sidebar items={items} collapsed={collapsed} onToggle={toggle} />

      <div className={`relative ${collapsed ? 'lg:ps-[84px]' : 'lg:ps-[264px]'}`}>
        <TopBar title={title} />
        <main id="dash-main" tabIndex={-1}
          className="pg-dash-content relative z-10 mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-10 pt-6 lg:pt-9 pb-28 lg:pb-14 focus:outline-none">
          {children ?? <Suspense fallback={<LoadingBlock rows={4} className="pt-4" />}><Outlet /></Suspense>}
        </main>
      </div>

      <MobileNav items={items} />
    </div>
  );
}
