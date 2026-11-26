import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import LangToggle from './LangToggle';
import { useAuth } from '../lib/auth';
import { STORE_ENABLED } from '../lib/store';
import { scrollTo } from '../utils/scrollTo';

interface Props { onOpenModal: () => void; }

type NavItem = { key: string; label: string; to?: string; section?: string };

// Home sections watched by the scroll-spy, in page order.
const SPY_IDS = ['home', 'services', 'bots', 'tools', 'platforms', 'join'];

/**
 * Scroll-spy: the active home section is the last one whose top has passed a
 * line at 40% of the viewport. An IntersectionObserver on the sections (plus
 * scroll, for the jump back to the top) triggers the re-check.
 */
function useScrollSpy(enabled: boolean): string {
  const [active, setActive] = useState('home');
  useEffect(() => {
    if (!enabled) return;
    const compute = () => {
      if (window.scrollY < 80) { setActive('home'); return; }
      const line = window.innerHeight * 0.4;
      let current = 'home';
      for (const id of SPY_IDS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    const io = new IntersectionObserver(compute, { rootMargin: '-40% 0px -59% 0px' });
    // Sections mount with the page; observe once they exist.
    const raf = requestAnimationFrame(() => {
      SPY_IDS.forEach(s => { const el = document.getElementById(s); if (el) io.observe(el); });
      compute();
    });
    window.addEventListener('scroll', compute, { passive: true });
    return () => { cancelAnimationFrame(raf); io.disconnect(); window.removeEventListener('scroll', compute); };
  }, [enabled]);
  return active;
}

/**
 * Site-wide header (home and sub-pages). At the top it sits inside the hero
 * frame: logo, centred links, outline pill at the end. Once the page scrolls it
 * condenses into a floating glass capsule. Scroll-spy on the home page.
 */
export default function SiteHeader({ onOpenModal }: Props) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isSignedIn, user } = useAuth();
  const onHome = pathname === '/';
  const spy = useScrollSpy(onHome);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [menuOpen]);

  const items: NavItem[] = [
    { key: 'home', label: t('nav.home'), to: '/' },
    { key: 'services', label: t('nav.services'), section: 'services' },
    { key: 'bots', label: t('nav.products'), to: '/bots' },
    { key: 'tools', label: t('nav.tools'), section: 'tools' },
    { key: 'platforms', label: t('nav.platforms'), section: 'platforms' },
    { key: 'join', label: t('nav.join'), section: 'join' },
  ];

  const activeKey = onHome ? spy : pathname.startsWith('/bots') ? 'bots' : '';

  const go = (item: NavItem) => {
    setMenuOpen(false);
    if (item.section) {
      if (onHome) scrollTo(item.section);
      else navigate(`/#${item.section}`);
      return;
    }
    if (item.to === '/' && onHome) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (item.to) navigate(item.to);
  };

  const accountLabel = isSignedIn ? t('nav.account') : t('nav.signin');
  const initial = (user?.name?.trim()?.[0] ?? '').toUpperCase();
  const condensed = scrolled || menuOpen;

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-50 print:hidden px-3 sm:px-5 pt-3 sm:pt-4 pointer-events-none">
        <div
          className={`pointer-events-auto mx-auto flex items-center justify-between gap-3 rounded-full border transition-[background-color,border-color,box-shadow,max-width] duration-500 ease-out
            ps-4 pe-2 sm:ps-6 sm:pe-3 py-2 lg:grid lg:grid-cols-[1fr_auto_1fr] ${
            condensed
              ? 'max-w-[1120px] bg-bg/70 backdrop-blur-xl backdrop-saturate-150 border-white/10 shadow-[0_10px_40px_-12px_rgba(0,0,0,0.7)]'
              : 'max-w-[1400px] bg-transparent border-transparent'}`}>
          <div className="shrink-0 whitespace-nowrap lg:justify-self-start"><Logo /></div>

          {/* Desktop nav — centred */}
          <nav aria-label={t('nav.main')} className="hidden lg:flex items-center gap-1 xl:gap-2">
            {items.map(item => {
              const active = activeKey === item.key;
              return (
                <a key={item.key} href={item.to ?? `/#${item.section}`}
                  onClick={e => { e.preventDefault(); go(item); }}
                  aria-current={active ? (item.section ? 'location' : 'page') : undefined}
                  className={`relative px-3 py-2 text-[13px] xl:text-sm whitespace-nowrap rounded-full transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60 ${
                    active ? 'text-ink' : 'text-muted hover:text-ink'}`}>
                  {item.label}
                  <span aria-hidden="true"
                    className={`absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2 bottom-0 w-1 h-1 rounded-full bg-lavender shadow-[0_0_8px_2px_rgba(165,124,251,0.7)] transition-opacity duration-300 ${
                      active ? 'opacity-100' : 'opacity-0'}`} />
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5 lg:justify-self-end">
            <LangToggle />
            {STORE_ENABLED ? (
              <>
                <button type="button" onClick={onOpenModal}
                  className="hidden xl:inline-flex text-[13px] text-muted hover:text-ink px-3 py-2 rounded-full transition-colors cursor-pointer whitespace-nowrap">
                  {t('nav.cta')}
                </button>
                <Link to={isSignedIn ? '/dashboard' : '/login'} aria-label={accountLabel}
                  className="pg-btn pg-btn--outline pg-btn--sm !ps-1.5 !py-1.5">
                  <span className="w-6 h-6 rounded-full bg-primary/30 flex items-center justify-center text-[10px] font-semibold" aria-hidden="true">
                    {isSignedIn && initial ? initial : (
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>
                    )}
                  </span>
                  <span className="hidden min-[400px]:inline">{accountLabel}</span>
                </Link>
              </>
            ) : (
              <button type="button" onClick={onOpenModal}
                className="pg-btn pg-btn--outline pg-btn--sm hidden sm:inline-flex">
                {t('nav.cta')}
              </button>
            )}
            <button type="button" onClick={() => setMenuOpen(v => !v)}
              aria-label={menuOpen ? t('nav.close_menu') : t('nav.open_menu')} aria-expanded={menuOpen} aria-controls="pg-mobile-menu"
              className="lg:hidden w-9 h-9 rounded-full border border-white/10 flex flex-col items-center justify-center gap-[5px] hover:border-lavender/50 transition-colors cursor-pointer">
              <span className={`block w-4 h-px bg-ink/80 origin-center transition-transform duration-300 ${menuOpen ? 'rotate-45 translate-y-[6px]' : ''}`} />
              <span className={`block w-4 h-px bg-ink/80 transition-opacity duration-300 ${menuOpen ? 'opacity-0' : ''}`} />
              <span className={`block w-4 h-px bg-ink/80 origin-center transition-transform duration-300 ${menuOpen ? '-rotate-45 -translate-y-[6px]' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu (CSS-only entrance) */}
      {menuOpen && (
        <div id="pg-mobile-menu" role="dialog" aria-modal="true" aria-label={t('nav.main')}
          className="pg-fade-in fixed inset-0 z-40 lg:hidden bg-bg/95 backdrop-blur-xl flex flex-col items-center justify-center gap-6 px-6 overflow-hidden">
          <div aria-hidden="true" className="pg-beams" />
          <nav className="relative flex flex-col items-center gap-5" aria-label={t('nav.main')}>
            {items.map((item, i) => {
              const active = activeKey === item.key;
              return (
                <a key={item.key} href={item.to ?? `/#${item.section}`}
                  onClick={e => { e.preventDefault(); go(item); }}
                  aria-current={active ? 'page' : undefined}
                  style={{ ['--d' as string]: `${i * 45}ms` }}
                  className={`pg-rise relative pg-display text-2xl transition-colors ${active ? 'text-ink' : 'text-muted hover:text-ink'}`}>
                  {item.label}
                  {active && <span aria-hidden="true" className="absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2 -bottom-2 w-1 h-1 rounded-full bg-lavender shadow-[0_0_8px_2px_rgba(165,124,251,0.7)]" />}
                </a>
              );
            })}
          </nav>
          <div className="pg-rise relative flex flex-col items-stretch gap-3 w-full max-w-xs mt-4" style={{ ['--d' as string]: `${items.length * 45}ms` }}>
            {STORE_ENABLED && (
              <Link to={isSignedIn ? '/dashboard' : '/login'} onClick={() => setMenuOpen(false)}
                className="pg-btn pg-btn--light pg-btn--lg">
                {accountLabel}
              </Link>
            )}
            <button type="button" onClick={() => { setMenuOpen(false); onOpenModal(); }}
              className="pg-btn pg-btn--outline pg-btn--lg">
              {t('nav.cta')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
