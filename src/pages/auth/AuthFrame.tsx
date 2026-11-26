import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from '../../components/Logo';
import LangToggle from '../../components/LangToggle';
import { Arrow, Beams, HorizonArc, Reveal, Sparkline } from '../../components/ui';
import { PRODUCTS } from '../../data/products';
import './auth.css';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const phoneDigitsOk = (v: string) => { const d = v.replace(/\D/g, '').replace(/^0+/, ''); return d.length >= 6 && d.length <= 14; };

/** How long the success check shows before redirecting. */
export const SUCCESS_DELAY_MS = 1100;

/** Respect prefers-reduced-motion for the success pause too. */
export function successDelay(): number {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SUCCESS_DELAY_MS; } catch { return SUCCESS_DELAY_MS; }
}

// Decorative per-bot sparklines for the brand panel.
const SPARKS = [
  [12, 14, 13, 18, 17, 22, 21, 26, 25, 30],
  [20, 18, 22, 19, 24, 23, 27, 25, 29, 31],
  [15, 17, 16, 15, 19, 21, 20, 24, 23, 27],
];

/** Desktop brand panel: beams from the top, horizon arc at the bottom, the three bots in between. */
function BrandPanel() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  return (
    <aside className="pg-auth-panel hidden lg:flex flex-col justify-between min-h-[100dvh] px-10 xl:px-14 pt-10" aria-label={t('auth.brand_label')}>
      <Beams />
      <div className="relative z-10 flex items-center justify-between"><Logo /></div>

      <div className="relative z-10 max-w-lg py-12">
        <p className="mb-5 text-xs text-lavender uppercase tracking-[0.18em] rtl:tracking-normal">{t('auth.brand_eyebrow')}</p>
        <h1 className="pg-display text-4xl xl:text-[3.4rem] text-ink">
          {t('auth.panel_title_1')}<br />
          <span className="bg-gradient-to-b from-light via-light to-lavender bg-clip-text text-transparent">{t('auth.panel_title_2')}</span>
        </h1>
        <p className="text-sm xl:text-base text-muted leading-relaxed mt-5 max-w-md">{t('auth.brand_sub')}</p>

        <ul className="mt-10 flex flex-col gap-3 max-w-sm" aria-label={t('nav.products')}>
          {PRODUCTS.map((p, i) => (
            <Reveal as="li" key={p.slug} delay={200 + i * 90}
              className="pg-glow-card flex items-center gap-4 px-4 py-3">
              <span className="text-xl leading-none font-medium tabular-nums text-lavender" aria-hidden="true">0{i + 1}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium text-ink truncate">{isAr ? p.nameAr : p.nameEn}</span>
                <span className="block text-[11px] text-muted truncate">{p.pair.split('·')[0].trim()} · {isAr ? p.strategyAr : p.strategyEn}</span>
              </span>
              <span className="w-20 shrink-0" dir="ltr"><Sparkline values={SPARKS[i % SPARKS.length]} height={32} /></span>
            </Reveal>
          ))}
        </ul>
      </div>

      <div className="relative -mx-10 xl:-mx-14">
        <HorizonArc height="150px" top="70px" width="max(170%, 900px)" fade={false} />
        <p className="absolute inset-x-0 bottom-6 z-10 flex flex-wrap justify-center items-center gap-x-3 gap-y-1 px-6 text-xs text-muted">
          {[t('auth.trust_platforms'), t('auth.trust_hours'), t('auth.trust_payments')].map((x, i) => (
            <span key={x} className="flex items-center gap-3">
              {i > 0 && <span className="w-1 h-1 rounded-full bg-lavender/60" aria-hidden="true" />}
              {x}
            </span>
          ))}
        </p>
      </div>
    </aside>
  );
}

/**
 * Standalone auth layout (no site header/footer): form card + brand panel.
 * DOM order is form, panel — so in Arabic (RTL) the panel sits on the left and the
 * form on the right, mirrored in English. On mobile the panel becomes a compact band.
 * Motion is CSS only: the card pops in, each step slides in (.pg-step-in), the
 * success state pops in; prefers-reduced-motion switches all of it off.
 */
export default function AuthFrame({ title, sub, children, footer, stepKey, success }: {
  title: string; sub?: ReactNode; children: ReactNode; footer?: ReactNode;
  /** Changes when a multi-step form moves on, to animate the swap. */
  stepKey?: string;
  /** Shown as an animated check in place of the form just before redirecting. */
  success?: string | null;
}) {
  const { t } = useTranslation();

  // A new step (or the success state) starts at the top of the page, e.g. on phones.
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [stepKey, success]);

  useEffect(() => {
    document.title = `${title} · Pro Global Solutions`;
    return () => { document.title = 'Pro Global Solutions'; };
  }, [title]);

  return (
    <div className="pg-auth grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <main className="pg-auth-main relative flex flex-col min-h-[100dvh]">
        {/* Mobile brand band */}
        <div className="pg-auth-panel lg:hidden px-5 pt-5 pb-8">
          <Beams />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <Logo />
            <LangToggle />
          </div>
          <p className="relative z-10 pg-display text-2xl text-ink mt-8">
            {t('auth.panel_title_1')} <span className="text-lavender">{t('auth.panel_title_2')}</span>
          </p>
        </div>

        <div className="hidden lg:flex items-center justify-between px-10 xl:px-14 pt-8">
          <Link to="/" className="inline-flex items-center gap-2 text-xs text-muted hover:text-ink transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
            <Arrow className="rotate-180" /> {t('auth.back_to_site')}
          </Link>
          <LangToggle />
        </div>

        <div className="relative flex-1 flex items-start lg:items-center justify-center px-4 sm:px-8 py-8 lg:py-12">
          <div className="w-full max-w-[440px]">
            <div className="pg-pop-in pg-glow-card p-6 sm:p-9">
              {success ? (
                <div key="success" role="status" aria-live="polite" className="pg-pop-in py-10 flex flex-col items-center text-center">
                  <svg width="96" height="96" viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx="50" cy="50" r="46" fill="rgba(52,211,153,0.08)" stroke="rgba(52,211,153,0.2)" strokeWidth="2" />
                    <circle className="pg-success-ring" cx="50" cy="50" r="46" fill="none" stroke="#34D399" strokeWidth="3" strokeLinecap="round" transform="rotate(-90 50 50)" />
                    <path className="pg-success-tick" d="M32 51l12 12 24-26" fill="none" stroke="#34D399" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <p className="pg-display text-2xl text-ink mt-6">{success}</p>
                  <p className="text-xs text-muted mt-2">{t('auth.redirecting')}</p>
                </div>
              ) : (
                <div key={stepKey ?? 'form'} className={stepKey ? 'pg-step-in' : undefined}>
                  <h2 className="pg-display text-[1.75rem] sm:text-3xl text-ink">{title}</h2>
                  {sub ? <div className="text-sm text-muted leading-relaxed mt-2.5 mb-7">{sub}</div> : <div className="mb-7" />}
                  {children}
                </div>
              )}
            </div>
            {footer && !success && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
            <Link to="/" className="lg:hidden mt-6 flex justify-center items-center gap-2 text-xs text-muted hover:text-ink">
              <Arrow className="rotate-180" /> {t('auth.back_to_site')}
            </Link>
          </div>
        </div>
      </main>

      <BrandPanel />
    </div>
  );
}

/** Error banner that slides in and shakes each time the message changes. */
export function AuthError({ message }: { message: string }) {
  return (
    <div aria-live="assertive" aria-atomic="true">
      {message && (
        <div key={message} role="alert"
          className="pg-shake flex items-start gap-2.5 rounded-2xl border border-danger/40 bg-danger/[0.08] px-4 py-3 text-sm text-ink/85 leading-relaxed">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FF5C7A" strokeWidth="2" strokeLinecap="round" className="mt-0.5 shrink-0" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}

/** 6 separate digit boxes: paste fills all, typing auto-advances, Backspace goes back. */
export function OtpBoxes({ value, onChange, onComplete, label, error, disabled }: {
  value: string; onChange: (v: string) => void; onComplete?: (v: string) => void;
  label: string; error?: string; disabled?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? '');

  // Start in the first box, and go back to it whenever the code is cleared (e.g. after a wrong code).
  useEffect(() => { if (!value && !disabled) refs.current[0]?.focus(); }, [value, disabled]);

  const commit = (arr: string[]) => {
    // Keep positions: empty boxes become spaces internally, trimmed at the end.
    const next = arr.map(d => d || ' ').join('').replace(/\s+$/, '');
    onChange(next);
    if (/^\d{6}$/.test(next) && onComplete) onComplete(next);
  };

  const fill = (raw: string, from: number) => {
    const clean = raw.replace(/\D/g, '');
    if (!clean) return;
    const arr = digits.map(d => (d === ' ' ? '' : d));
    let i = from;
    for (const ch of clean) { if (i > 5) break; arr[i++] = ch; }
    commit(arr);
    refs.current[Math.min(i, 5)]?.focus();
  };

  const setAt = (i: number, d: string) => {
    const arr = digits.map(x => (x === ' ' ? '' : x));
    arr[i] = d;
    commit(arr);
  };

  const onKey = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[i] && digits[i] !== ' ') setAt(i, '');
      else if (i > 0) { e.preventDefault(); setAt(i - 1, ''); refs.current[i - 1]?.focus(); }
    } else if (e.key === 'ArrowLeft') { e.preventDefault(); refs.current[Math.max(0, i - 1)]?.focus(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); refs.current[Math.min(5, i + 1)]?.focus(); }
  };

  return (
    <div>
      <p id="otp-label" className="pg-label !mb-2.5">{label}</p>
      {/* Codes read left to right in both languages. */}
      <div role="group" aria-labelledby="otp-label" dir="ltr" className="grid grid-cols-6 gap-2 sm:gap-2.5">
        {digits.map((d, i) => {
          const shown = d === ' ' ? '' : d;
          return (
            <input key={i} ref={el => { refs.current[i] = el; }}
              className={`pg-otp-box${shown ? ' is-filled' : ''}${error ? ' is-error' : ''}`}
              value={shown} disabled={disabled}
              inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
              aria-label={`${label} ${i + 1}/6`} aria-invalid={error ? true : undefined}
              onFocus={e => e.currentTarget.select()}
              onKeyDown={onKey(i)}
              onPaste={(e: ClipboardEvent<HTMLInputElement>) => { e.preventDefault(); fill(e.clipboardData.getData('text'), i); }}
              onChange={e => {
                const v = e.target.value.replace(/\D/g, '');
                if (v.length > 1) { fill(v, v.length >= 6 ? 0 : i); return; } // one-time-code autofill / overtyping
                setAt(i, v);
                if (v && i < 5) refs.current[i + 1]?.focus();
              }} />
          );
        })}
      </div>
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}

/** 1 (weak) – 4 (strong): length plus character variety. */
export function passwordScore(pw: string): number {
  if (!pw) return 0;
  if (pw.length < 8) return 1;
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(pw)).length;
  return Math.min(4, 1 + (pw.length >= 12 ? 1 : 0) + (classes >= 2 ? 1 : 0) + (classes >= 3 ? 1 : 0));
}

export function PasswordStrength({ password }: { password: string }) {
  const { t } = useTranslation();
  if (!password) return null;
  const score = passwordScore(password);
  const colors = ['rgba(255,255,255,0.1)', '#FF5C7A', '#F5C542', '#A57CFB', '#34D399'];
  const names = ['', t('auth.pw_weak'), t('auth.pw_fair'), t('auth.pw_good'), t('auth.pw_strong')];
  return (
    <div className="mt-2.5" aria-live="polite">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map(i => (
          <span key={i} className="h-1 rounded-full transition-colors duration-300" style={{ background: i <= score ? colors[score] : colors[0] }} />
        ))}
      </div>
      <p className="mt-1.5 text-xs" style={{ color: colors[score] }}>{t('auth.pw_strength')}: {names[score]}</p>
    </div>
  );
}
