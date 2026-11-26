import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Logo from '../../components/Logo';
import LangToggle from '../../components/LangToggle';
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

// Tiny per-bot sparkline paths (decorative).
const SPARKS = [
  'M2 22 L12 18 L20 20 L30 10 L40 13 L50 6 L62 8',
  'M2 16 L12 20 L22 12 L32 15 L42 8 L52 11 L62 4',
  'M2 20 L12 14 L22 17 L32 9 L42 12 L52 5 L62 7',
];

function BrandPanel() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  return (
    <aside className="pg-auth-panel hidden lg:flex flex-col justify-between p-10 xl:p-14 min-h-[100dvh]" aria-label={t('auth.brand_label')}>
      <span className="pg-mesh pg-mesh-a" aria-hidden="true" />
      <span className="pg-mesh pg-mesh-b" aria-hidden="true" />
      <span className="pg-mesh pg-mesh-c" aria-hidden="true" />

      <div className="flex items-center justify-between"><Logo /></div>

      <div className="max-w-lg">
        <p className="font-body text-[11px] tracking-[0.25em] rtl:tracking-normal uppercase text-[#00E5FF]/80 mb-5">{t('auth.brand_eyebrow')}</p>
        <h1 className="font-display font-extrabold text-4xl xl:text-[3.4rem] leading-[1.04] rtl:leading-[1.3] tracking-[-0.03em] rtl:tracking-normal text-[#F0F0FF]">
          {t('auth.panel_title_1')}<br />
          <span className="bg-gradient-to-r from-[#C084FC] via-[#A855F7] to-[#00E5FF] bg-clip-text text-transparent">{t('auth.panel_title_2')}</span>
        </h1>
        <p className="font-body text-sm xl:text-base text-[#F0F0FF]/55 leading-relaxed mt-5 max-w-md">{t('auth.brand_sub')}</p>

        <ul className="mt-10 flex flex-col gap-3 max-w-sm" aria-label={t('nav.products')}>
          {PRODUCTS.map((p, i) => (
            <li key={p.slug} className="pg-chip flex items-center gap-4 rounded-2xl border px-4 py-3 backdrop-blur-md"
              style={{ borderColor: p.accentColor + '33', background: `linear-gradient(110deg, ${p.accentColor}14, rgba(13,13,13,0.6) 60%)` }}>
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.accentColor, boxShadow: `0 0 12px ${p.accentColor}` }} aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block font-display font-bold text-sm text-[#F0F0FF] truncate">{isAr ? p.nameAr : p.nameEn}</span>
                <span className="block font-body text-[11px] text-[#F0F0FF]/40 truncate">{p.pair.split('·')[0].trim()} · {isAr ? p.strategyAr : p.strategyEn}</span>
              </span>
              <svg width="64" height="26" viewBox="0 0 64 26" fill="none" aria-hidden="true">
                <path className="pg-spark" d={SPARKS[i % SPARKS.length]} stroke={p.accentColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </li>
          ))}
        </ul>
      </div>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-xs text-[#F0F0FF]/40">
        {[t('auth.trust_platforms'), t('auth.trust_hours'), t('auth.trust_payments')].map((x, i) => (
          <span key={x} className="flex items-center gap-3">
            {i > 0 && <span className="w-1 h-1 rounded-full bg-[#F0F0FF]/25" aria-hidden="true" />}
            {x}
          </span>
        ))}
      </p>
    </aside>
  );
}

/**
 * Standalone auth layout (no site header/footer): brand panel + glass form card.
 * DOM order is form, panel — so in Arabic (RTL) the panel sits on the left and the
 * form on the right, mirrored in English. On mobile the panel becomes a compact band.
 */
export default function AuthFrame({ title, sub, children, footer, stepKey, success }: {
  title: string; sub?: ReactNode; children: ReactNode; footer?: ReactNode;
  /** Changes when a multi-step form moves on, to animate the swap. */
  stepKey?: string;
  /** Shown as an animated check in place of the form just before redirecting. */
  success?: string | null;
}) {
  const { t, i18n } = useTranslation();
  const reduced = useReducedMotion();
  const dirSign = i18n.language === 'ar' ? -1 : 1;

  // A new step (or the success state) starts at the top of the page, e.g. on phones.
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [stepKey, success]);

  useEffect(() => {
    document.title = `${title} · Pro Global Solutions`;
    return () => { document.title = 'Pro Global Solutions'; };
  }, [title]);

  return (
    <div className="pg-auth grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <main className="relative flex flex-col min-h-[100dvh]">
        {/* Mobile brand band */}
        <div className="pg-auth-panel lg:hidden px-5 pt-5 pb-7">
          <span className="pg-mesh pg-mesh-a" aria-hidden="true" />
          <span className="pg-mesh pg-mesh-b" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <Logo />
            <LangToggle />
          </div>
          <p className="font-display font-extrabold text-2xl leading-tight rtl:leading-snug text-[#F0F0FF] mt-6">
            {t('auth.panel_title_1')} <span className="text-[#C084FC]">{t('auth.panel_title_2')}</span>
          </p>
        </div>

        <div className="hidden lg:flex items-center justify-between px-10 xl:px-14 pt-8">
          <Link to="/" className="inline-flex items-center gap-2 font-body text-xs text-[#F0F0FF]/50 hover:text-[#F0F0FF] transition-colors rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00E5FF]/50">
            <span className="rtl:-scale-x-100 inline-block" aria-hidden="true">←</span> {t('auth.back_to_site')}
          </Link>
          <LangToggle />
        </div>

        <div className="flex-1 flex items-start lg:items-center justify-center px-4 sm:px-8 py-8 lg:py-12">
          <div className="w-full max-w-[440px]">
            <motion.div className="pg-auth-card rounded-[28px] p-6 sm:p-9 relative overflow-hidden"
              initial={reduced ? false : { opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
              <AnimatePresence mode="wait" initial={false}>
                {success ? (
                  <motion.div key="success" role="status" aria-live="polite" className="py-10 flex flex-col items-center text-center"
                    initial={reduced ? false : { opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
                    <svg width="96" height="96" viewBox="0 0 100 100" aria-hidden="true">
                      <circle cx="50" cy="50" r="46" fill="rgba(34,197,94,0.08)" stroke="rgba(34,197,94,0.2)" strokeWidth="2" />
                      <circle className="pg-success-ring" cx="50" cy="50" r="46" fill="none" stroke="#22C55E" strokeWidth="3" strokeLinecap="round" transform="rotate(-90 50 50)" />
                      <path className="pg-success-tick" d="M32 51l12 12 24-26" fill="none" stroke="#22C55E" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <p className="font-display font-bold text-xl text-[#F0F0FF] mt-6">{success}</p>
                    <p className="font-body text-xs text-[#F0F0FF]/45 mt-2">{t('auth.redirecting')}</p>
                  </motion.div>
                ) : (
                  <motion.div key={stepKey ?? 'form'}
                    initial={reduced ? false : { opacity: 0, x: 18 * dirSign }} animate={{ opacity: 1, x: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, x: -18 * dirSign }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
                    <h2 className="font-display font-extrabold text-[1.7rem] sm:text-3xl text-[#F0F0FF] tracking-tight rtl:tracking-normal leading-tight">{title}</h2>
                    {sub ? <div className="font-body text-sm text-[#F0F0FF]/50 leading-relaxed mt-2 mb-7">{sub}</div> : <div className="mb-7" />}
                    {children}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
            {footer && !success && <div className="mt-6 text-center font-body text-sm text-[#F0F0FF]/50">{footer}</div>}
            <Link to="/" className="lg:hidden mt-6 flex justify-center items-center gap-2 font-body text-xs text-[#F0F0FF]/45 hover:text-[#F0F0FF]">
              <span className="rtl:-scale-x-100 inline-block" aria-hidden="true">←</span> {t('auth.back_to_site')}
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
          className="pg-shake flex items-start gap-2.5 rounded-xl border border-[#FF4D6D]/40 bg-[#FF4D6D]/[0.08] px-4 py-3 font-body text-sm text-[#F0F0FF]/85 leading-relaxed">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FF4D6D" strokeWidth="2" strokeLinecap="round" className="mt-0.5 shrink-0" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>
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
      <p id="otp-label" className="block font-body text-[11px] text-[#F0F0FF]/45 uppercase tracking-wider rtl:tracking-normal mb-2.5">{label}</p>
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
      {error && <p className="mt-2 font-body text-[11px] text-[#FF4D6D]" role="alert">{error}</p>}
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
  const colors = ['#1A1A2E', '#FF4D6D', '#F5C542', '#00E5FF', '#22C55E'];
  const names = ['', t('auth.pw_weak'), t('auth.pw_fair'), t('auth.pw_good'), t('auth.pw_strong')];
  return (
    <div className="mt-2.5" aria-live="polite">
      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map(i => (
          <span key={i} className="h-1 rounded-full transition-colors duration-300" style={{ background: i <= score ? colors[score] : '#1A1A2E' }} />
        ))}
      </div>
      <p className="mt-1.5 font-body text-[11px]" style={{ color: colors[score] }}>{t('auth.pw_strength')}: {names[score]}</p>
    </div>
  );
}
