import './i18n';
import { useState, useEffect, useLayoutEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigationType, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SiteHeader from './components/SiteHeader';
import CouponOfferPopup from './components/store/CouponOfferPopup';
import HeroSection from './sections/HeroSection';
import StatsSection from './sections/StatsSection';
import BotsSection from './sections/BotsSection';
import ServicesSection from './sections/ServicesSection';
import ToolsSection from './sections/ToolsSection';
import StatementSection from './sections/StatementSection';
import PlatformsSection from './sections/PlatformsSection';
import JoinSection from './sections/JoinSection';
import Footer from './sections/Footer';
import { AuthProvider } from './lib/auth';
import { RequireAuth } from './components/store/AccountButton';
import { SIGNUP_ENABLED, STORE_ENABLED } from './lib/store';

// Every page except home loads on demand, so the home page ships only what it renders.
// The lead form only loads once someone opens it (warmed up when the browser is idle).
const loadModal = () => import('./components/GetStartedModal');
const GetStartedModal = lazy(loadModal);
const ProductsPage = lazy(() => import('./pages/ProductsPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const CheckoutPage = lazy(() => import('./pages/store/CheckoutPage'));
const CryptoPaymentPage = lazy(() => import('./pages/store/CryptoPaymentPage'));
const CryptoCoinPage = lazy(() => import('./pages/store/CryptoCoinPage'));
const CryptoNetworkPage = lazy(() => import('./pages/store/CryptoNetworkPage'));
const PaymentCallbackPage = lazy(() => import('./pages/store/PaymentCallbackPage'));
const DashboardApp = lazy(() => import('./pages/dashboard/DashboardApp'));

function HomePage({ onOpenModal }: { onOpenModal: () => void }) {
  return (
    <>
      <HeroSection onOpenModal={onOpenModal} />
      <ServicesSection />
      <StatementSection />
      <StatsSection />
      <BotsSection onOpenModal={onOpenModal} />
      <ToolsSection />
      <PlatformsSection />
      <JoinSection onOpenModal={onOpenModal} />
    </>
  );
}

/** Store routes exist only in builds with VITE_STORE_ENABLED=1; otherwise they lead to /bots. */
function store(element: JSX.Element): JSX.Element {
  return STORE_ENABLED ? element : <Navigate to="/bots" replace />;
}

/** Register / forgot-password need the WhatsApp code sender (VITE_SIGNUP_ENABLED=1). */
function signup(element: JSX.Element): JSX.Element {
  return SIGNUP_ENABLED ? store(element) : <Navigate to="/login" replace />;
}

/** Invoice links in older e-mails point at /account/orders/:id/invoice. */
function LegacyInvoiceRedirect() {
  const { id } = useParams<{ id: string }>();
  return <Navigate to={id && /^[1-9]\d{0,18}$/.test(id) ? `/dashboard/orders/${id}/invoice` : '/dashboard/orders'} replace />;
}

function LegacyBotRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={`/bots/${slug ?? ''}`} replace />;
}

// Scroll position per history entry, for Back/Forward.
const savedScroll = new Map<string, number>();

/**
 * Every new page starts at the top, instantly (html has scroll-behavior: smooth,
 * so the jump is forced to 'instant'). Hash links (/#services) are scrolled by the
 * Shell instead. Back/Forward (POP) returns to the position saved for that entry:
 * the browser's own restoration runs before React renders the page, so it is
 * switched to manual and done here.
 */
function ScrollToTop() {
  const { pathname, hash, key } = useLocation();
  const navType = useNavigationType();

  useEffect(() => {
    try { window.history.scrollRestoration = 'manual'; } catch { /* old browsers */ }
  }, []);

  // Remember where this entry is scrolled to.
  useEffect(() => {
    const onScroll = () => savedScroll.set(key, window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [key]);

  useLayoutEffect(() => {
    if (hash && navType !== 'POP') return;
    if (navType !== 'POP') { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); return; }
    const target = savedScroll.get(key) ?? 0;
    // Lazy pages and images grow the document after the first paint: retry briefly.
    let tries = 0;
    let raf = 0;
    const restore = () => {
      window.scrollTo({ top: target, left: 0, behavior: 'instant' });
      if (Math.abs(window.scrollY - target) > 2 && tries++ < 40) raf = requestAnimationFrame(restore);
    };
    restore();
    return () => cancelAnimationFrame(raf);
  }, [pathname, hash, key, navType]);
  return null;
}

const AUTH_PATHS = /^\/(login|register|forgot-password)\/?$/;
// The customer dashboard is an app of its own (sidebar, top bar); /account* only redirects into it.
const APP_PATHS = /^\/(dashboard|account)(\/|$)/;

function Shell() {
  const { i18n } = useTranslation();
  const { pathname, hash } = useLocation();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMounted, setModalMounted] = useState(false);
  const openModal = () => { setModalMounted(true); setModalOpen(true); };

  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const id = w.requestIdleCallback ? w.requestIdleCallback(() => { loadModal(); }) : window.setTimeout(() => { loadModal(); }, 2500);
    return () => { if (!w.requestIdleCallback) window.clearTimeout(id); };
  }, []);

  useEffect(() => {
    document.documentElement.dir = i18n.language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = i18n.language;
  }, [i18n.language]);

  // Section links from other pages arrive as /#services etc.: scroll once the home page is in.
  useEffect(() => {
    if (pathname !== '/' || !hash) return;
    const id = hash.slice(1);
    const t = window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 120);
    return () => window.clearTimeout(t);
  }, [pathname, hash]);

  // Dashboard: standalone app shell, no site header/footer/popup.
  if (APP_PATHS.test(pathname)) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-bg" aria-busy="true" />}>
        <Routes>
          <Route path="/dashboard/*" element={store(<RequireAuth><DashboardApp /></RequireAuth>)} />
          <Route path="/account" element={store(<Navigate to="/dashboard" replace />)} />
          <Route path="/account/orders/:id/invoice" element={store(<LegacyInvoiceRedirect />)} />
          <Route path="/account/*" element={store(<Navigate to="/dashboard" replace />)} />
        </Routes>
      </Suspense>
    );
  }

  // Auth pages are standalone: no header, footer, popup or ticker.
  if (AUTH_PATHS.test(pathname)) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-bg" aria-busy="true" />}>
        <Routes>
          <Route path="/login" element={store(<LoginPage />)} />
          <Route path="/register" element={signup(<RegisterPage />)} />
          <Route path="/forgot-password" element={signup(<ForgotPasswordPage />)} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <div className="bg-bg relative">
      {modalMounted && (
        <Suspense fallback={null}>
          <GetStartedModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
        </Suspense>
      )}
      <SiteHeader onOpenModal={openModal} />
      <CouponOfferPopup />
      <main>
        <Suspense fallback={<div className="min-h-screen bg-bg" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<HomePage onOpenModal={openModal} />} />
          <Route path="/bots" element={<ProductsPage onOpenModal={openModal} />} />
          <Route path="/bots/:slug" element={<ProductDetailPage onOpenModal={openModal} />} />
          {/* Old URLs keep working. */}
          <Route path="/products" element={<Navigate to="/bots" replace />} />
          <Route path="/products/:slug" element={<LegacyBotRedirect />} />
          <Route path="/login" element={store(<LoginPage />)} />
          <Route path="/register" element={signup(<RegisterPage />)} />
          <Route path="/forgot-password" element={signup(<ForgotPasswordPage />)} />
          <Route path="/checkout/:packageId" element={store(<CheckoutPage />)} />
          <Route path="/checkout/:packageId/crypto" element={store(<CryptoCoinPage />)} />
          <Route path="/checkout/:packageId/crypto/:coin" element={store(<CryptoNetworkPage />)} />
          <Route path="/payment/crypto" element={store(<CryptoPaymentPage />)} />
          <Route path="/payment/callback" element={store(<PaymentCallbackPage />)} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>
      <div className="print:hidden"><Footer /></div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ScrollToTop />
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  );
}
