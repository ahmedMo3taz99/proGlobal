import { Link, Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { useAuth } from '../../lib/auth';
import { STORE_ENABLED } from '../../lib/store';

/** Header control: "Sign in" when signed out, "My account" when signed in. */
export default function AccountButton({ onNavigate, large = false }: { onNavigate?: () => void; large?: boolean }) {
  const { t } = useTranslation();
  const { isSignedIn, user } = useAuth();
  const initial = (user?.name?.trim()?.[0] ?? '').toUpperCase();
  if (!STORE_ENABLED) return null;

  if (large) {
    return (
      <Link to={isSignedIn ? '/dashboard' : '/login'} onClick={onNavigate}
        className="text-2xl font-medium text-ink/70 hover:text-lavender transition-colors">
        {isSignedIn ? t('nav.account') : t('nav.signin')}
      </Link>
    );
  }

  return (
    <Link to={isSignedIn ? '/dashboard' : '/login'} onClick={onNavigate} aria-label={isSignedIn ? t('nav.account') : t('nav.signin')}
      className="flex items-center gap-2 h-9 border border-white/10 rounded-full ps-1.5 pe-3 hover:border-lavender/50 transition-colors duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
      <span className="w-6 h-6 rounded-full flex items-center justify-center bg-gradient-to-br from-lavender to-primary text-white font-medium text-[11px]" aria-hidden="true">
        {isSignedIn && initial ? initial : (
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
          </svg>
        )}
      </span>
      <span className="text-xs text-muted font-medium whitespace-nowrap">
        {isSignedIn ? t('nav.account') : t('nav.signin')}
      </span>
    </Link>
  );
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isSignedIn } = useAuth();
  const loc = useLocation();
  if (!isSignedIn) {
    return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  }
  return <>{children}</>;
}

/** Only same-origin relative paths are honoured as a post-login destination. */
export function safeNext(raw: string | null, fallback = '/dashboard'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return fallback;
  // Backslashes ("/\\evil.com") and control characters can be read as another host.
  if (raw.includes('\\') || /[\u0000-\u001F\u007F]/.test(raw)) return fallback;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin !== window.location.origin) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
