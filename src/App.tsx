import './i18n';
import { useState, useEffect, useLayoutEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import GetStartedModal from './components/GetStartedModal';
import LangToggle from './components/LangToggle';
import Logo from './components/Logo';
import HeroSection from './sections/HeroSection';
import StatsSection from './sections/StatsSection';
import BotsSection from './sections/BotsSection';
import ServicesSection from './sections/ServicesSection';
import ToolsSection from './sections/ToolsSection';
import PlatformsSection from './sections/PlatformsSection';
import JoinSection from './sections/JoinSection';
import Footer from './sections/Footer';
import ProductsPage from './pages/ProductsPage';
import ProductDetailPage from './pages/ProductDetailPage';
import { AuthProvider } from './lib/auth';
import AccountButton, { RequireAuth } from './components/store/AccountButton';
import { STORE_ENABLED } from './lib/store';

// Store pages load on demand so the marketing pages stay as light as before.
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const CheckoutPage = lazy(() => import('./pages/store/CheckoutPage'));
const CryptoPaymentPage = lazy(() => import('./pages/store/CryptoPaymentPage'));
const PaymentCallbackPage = lazy(() => import('./pages/store/PaymentCallbackPage'));
const AccountPage = lazy(() => import('./pages/store/AccountPage'));
const InvoicePage = lazy(() => import('./pages/store/InvoicePage'));

gsap.registerPlugin(ScrollTrigger);

function HomePage({ onOpenModal }: { onOpenModal: () => void }) {
  return (
    <>
      <HeroSection onOpenModal={onOpenModal} />
      <StatsSection />
      <BotsSection onOpenModal={onOpenModal} />
      <ServicesSection onOpenModal={onOpenModal} />
      <ToolsSection />
      <PlatformsSection />
      <JoinSection onOpenModal={onOpenModal} />
    </>
  );
}

// The home page has its own nav inside the hero; other routes get this slim bar.
function SubpageHeader() {
  const { t } = useTranslation();
  return (
    <header className="absolute top-0 start-0 end-0 z-50 px-4 sm:px-6 md:px-12 py-5 flex items-center justify-between gap-3 print:hidden">
      <Logo />
      <div className="flex items-center gap-2 sm:gap-4">
        <Link to="/" className="hidden sm:block font-body text-xs text-[#F0F0FF]/50 hover:text-[#9333EA] tracking-wider uppercase transition-colors duration-300">
          {t('nav.home', { defaultValue: 'Home' })}
        </Link>
        <Link to="/bots" className="hidden sm:block font-body text-xs text-[#F0F0FF]/50 hover:text-[#9333EA] tracking-wider rtl:tracking-normal uppercase transition-colors duration-300">
          {t('nav.products')}
        </Link>
        <LangToggle />
        <AccountButton />
      </div>
    </header>
  );
}

/** Store routes exist only in builds with VITE_STORE_ENABLED=1; otherwise they lead to /bots. */
function store(element: JSX.Element): JSX.Element {
  return STORE_ENABLED ? element : <Navigate to="/bots" replace />;
}

function LegacyBotRedirect() {
  const { slug } = useParams<{ slug: string }>();
  return <Navigate to={`/bots/${slug ?? ''}`} replace />;
}

function Shell() {
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  const [modalOpen, setModalOpen] = useState(false);
  const openModal = () => setModalOpen(true);

  useEffect(() => {
    document.documentElement.dir = i18n.language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = i18n.language;
    // Text lengths change with the language, so pinned positions must be re-measured
    ScrollTrigger.refresh();
  }, [i18n.language]);

  // Synchronously revert GSAP pins before React's commit phase to prevent removeChild DOM errors
  useLayoutEffect(() => {
    return () => { ScrollTrigger.getAll().forEach(st => st.kill()); };
  }, [pathname]);

  // After new route renders, re-measure any new ScrollTriggers
  useEffect(() => {
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  return (
    <div className="bg-[#030303] relative">
      <GetStartedModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
      {pathname !== '/' && <SubpageHeader />}
      <main>
        <Suspense fallback={<div className="min-h-screen bg-[#030303]" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<HomePage onOpenModal={openModal} />} />
          <Route path="/bots" element={<ProductsPage onOpenModal={openModal} />} />
          <Route path="/bots/:slug" element={<ProductDetailPage onOpenModal={openModal} />} />
          {/* Old URLs keep working. */}
          <Route path="/products" element={<Navigate to="/bots" replace />} />
          <Route path="/products/:slug" element={<LegacyBotRedirect />} />
          <Route path="/login" element={store(<LoginPage />)} />
          <Route path="/register" element={store(<RegisterPage />)} />
          <Route path="/forgot-password" element={store(<ForgotPasswordPage />)} />
          <Route path="/checkout/:packageId" element={store(<CheckoutPage />)} />
          <Route path="/payment/crypto" element={store(<CryptoPaymentPage />)} />
          <Route path="/payment/callback" element={store(<PaymentCallbackPage />)} />
          <Route path="/account" element={store(<RequireAuth><AccountPage /></RequireAuth>)} />
          <Route path="/account/orders/:id/invoice" element={store(<RequireAuth><InvoicePage /></RequireAuth>)} />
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
        <Shell />
      </AuthProvider>
    </BrowserRouter>
  );
}
