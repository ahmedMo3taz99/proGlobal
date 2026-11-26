import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'motion/react';
import Logo from './Logo';
import LangToggle from './LangToggle';
import { useAuth } from '../lib/auth';
import { STORE_ENABLED } from '../lib/store';
import { scrollTo } from '../utils/scrollTo';

interface Props { onOpenModal: () => void; }

type NavItem = { key: string; label: string; to?: string; section?: string };

// Home sections watched by the scroll-spy, in page order.
const SPY_IDS = ['home', 'bots', 'services', 'tools', 'platforms', 'join'];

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
 * Site-wide header (home and sub-pages), modelled on the Pro Traders header:
 * accent colour + small underline for the active item, scroll-spy on the home
 * page, sticky with blur once the page scrolls, and a gradient account pill.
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
    { key: 'bots', label: t('nav.products'), to: '/bots' },
    { key: 'services', label: t('nav.services'), section: 'services' },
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

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-50 print:hidden transition-[background-color,border-color,backdrop-filter,padding] duration-300 border-b ${
          scrolled || menuOpen
            ? 'bg-[#030303]/75 backdrop-blur-xl backdrop-saturate-150 border-[#1A1A2E] py-3'
            : 'bg-transparent border-transparent py-5'}`}>
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 md:px-12 flex items-center justify-between gap-4">
          <div className="shrink-0 whitespace-nowrap"><Logo /></div>

          {/* Desktop nav */}
          <nav aria-label={t('nav.main')} className="hidden lg:flex items-center gap-0 xl:gap-2">
            {items.map(item => {
              const active = activeKey === item.key;
              return (
                <a key={item.key} href={item.to ?? `/#${item.section}`}
                  onClick={e => { e.preventDefault(); go(item); }}
                  aria-current={active ? (item.section ? 'location' : 'page') : undefined}
                  className={`group relative px-2.5 xl:px-3 py-2 font-body text-[11px] xl:text-[13px] tracking-wider rtl:tracking-normal uppercase rtl:normal-case rtl:text-sm whitespace-nowrap transition-colors duration-200 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/50 ${
                    active ? 'text-[#C084FC]' : 'text-[#F0F0FF]/55 hover:text-[#F0F0FF]'}`}>
                  {item.label}
                  {/* Underline bar: 60% when active, grows to 40% on hover. */}
                  <span aria-hidden="true"
                    className={`absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2 -bottom-0.5 h-[2px] rounded-full bg-[#9333EA] transition-[width] duration-300 ${
                      active ? 'w-[60%]' : 'w-0 group-hover:w-[40%]'}`} />
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <LangToggle />
            {STORE_ENABLED ? (
              <>
                <button type="button" onClick={onOpenModal}
                  className="hidden xl:inline-flex font-body text-xs font-semibold text-[#F0F0FF]/70 hover:text-[#F0F0FF] px-3 py-2 rounded-full transition-colors cursor-pointer whitespace-nowrap">
                  {t('nav.cta')}
                </button>
                <Link to={isSignedIn ? '/account' : '/login'} aria-label={accountLabel}
                  className="pg-pill inline-flex items-center gap-2 rounded-full ps-1.5 pe-4 py-1.5 sm:pe-5 sm:py-2 font-body font-semibold text-[12px] sm:text-[13px] text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#030303]">
                  <span className="w-6 h-6 rounded-full bg-white/15 flex items-center justify-center font-display font-bold text-[10px]" aria-hidden="true">
                    {isSignedIn && initial ? initial : (
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></svg>
                    )}
                  </span>
                  <span className="hidden min-[400px]:inline">{accountLabel}</span>
                </Link>
              </>
            ) : (
              <button type="button" onClick={onOpenModal}
                className="pg-pill hidden sm:inline-flex rounded-full px-5 py-2 font-body font-semibold text-xs text-white tracking-wider rtl:tracking-normal uppercase whitespace-nowrap cursor-pointer">
                {t('nav.cta')}
              </button>
            )}
            <button type="button" onClick={() => setMenuOpen(v => !v)}
              aria-label={menuOpen ? t('nav.close_menu') : t('nav.open_menu')} aria-expanded={menuOpen} aria-controls="pg-mobile-menu"
              className="lg:hidden w-9 h-9 rounded-full border border-[#1A1A2E] flex flex-col items-center justify-center gap-[5px] hover:border-[#9333EA]/40 transition-colors cursor-pointer">
              <span className={`block w-4 h-px bg-[#F0F0FF]/70 origin-center transition-transform duration-300 ${menuOpen ? 'rotate-45 translate-y-[6px]' : ''}`} />
              <span className={`block w-4 h-px bg-[#F0F0FF]/70 transition-opacity duration-300 ${menuOpen ? 'opacity-0' : ''}`} />
              <span className={`block w-4 h-px bg-[#F0F0FF]/70 origin-center transition-transform duration-300 ${menuOpen ? '-rotate-45 -translate-y-[6px]' : ''}`} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div id="pg-mobile-menu" role="dialog" aria-modal="true" aria-label={t('nav.main')}
            className="fixed inset-0 z-40 lg:hidden bg-[#030303]/95 backdrop-blur-xl flex flex-col items-center justify-center gap-6 px-6"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
            <nav className="flex flex-col items-center gap-5" aria-label={t('nav.main')}>
              {items.map((item, i) => {
                const active = activeKey === item.key;
                return (
                  <motion.a key={item.key} href={item.to ?? `/#${item.section}`}
                    onClick={e => { e.preventDefault(); go(item); }}
                    aria-current={active ? 'page' : undefined}
                    initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.05, duration: 0.3 }}
                    className={`relative font-display font-bold text-2xl transition-colors ${active ? 'text-[#C084FC]' : 'text-[#F0F0FF]/70 hover:text-[#F0F0FF]'}`}>
                    {item.label}
                    {active && <span aria-hidden="true" className="absolute start-1/2 -translate-x-1/2 rtl:translate-x-1/2 -bottom-1.5 w-8 h-[2px] rounded-full bg-[#9333EA]" />}
                  </motion.a>
                );
              })}
            </nav>
            <motion.div className="flex flex-col items-stretch gap-3 w-full max-w-xs mt-4"
              initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: items.length * 0.05, duration: 0.3 }}>
              {STORE_ENABLED && (
                <Link to={isSignedIn ? '/account' : '/login'} onClick={() => setMenuOpen(false)}
                  className="pg-pill rounded-full py-3.5 text-center font-body font-bold text-sm text-white">
                  {accountLabel}
                </Link>
              )}
              <button type="button" onClick={() => { setMenuOpen(false); onOpenModal(); }}
                className="rounded-full py-3.5 font-body font-bold text-sm border border-[#9333EA]/40 text-[#E9D5FF] hover:bg-[#9333EA]/10 transition-colors cursor-pointer">
                {t('nav.cta')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
