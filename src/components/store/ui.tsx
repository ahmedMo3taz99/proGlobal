// Shared building blocks for the storefront pages (checkout, payment, account, auth).
// Built on the design system (DESIGN.md): full-bleed Frame + Beams, token colours,
// pill buttons, .pg-field inputs. No animation library: entrances are CSS (.pg-rise).
import { forwardRef, useId, useState, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { COUNTRIES, type Country } from '../../data/countries';
import { isFailed, isPaid } from '../../lib/store';
import { Beams, Frame } from '../ui';

/** Full-bleed page shell: beams from the top edge, readable column in the middle. */
export function PageShell({ children, width = 'max-w-6xl' }: { children: ReactNode; width?: string }) {
  // overflow-clip, not hidden: a hidden box can still be scrolled sideways by focus() in RTL.
  return (
    <Frame className="min-h-screen !overflow-clip">
      <Beams className="!h-[620px] opacity-70" />
      <div className={`relative z-10 ${width} mx-auto px-5 sm:px-8 pt-28 sm:pt-36 pb-24`}>
        {children}
      </div>
    </Frame>
  );
}

/** Small lavender eyebrow above a page title. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 inline-flex items-center gap-2 text-xs sm:text-[13px] text-lavender uppercase tracking-[0.18em] rtl:tracking-normal">
      <span className="w-1.5 h-1.5 rounded-full bg-lavender shadow-[0_0_8px_2px_rgba(165,124,251,0.55)]" aria-hidden="true" />
      {children}
    </p>
  );
}

/** Page title in the display style. */
export function PageTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <h1 className={`pg-display text-3xl sm:text-4xl lg:text-5xl text-ink ${className}`}>{children}</h1>;
}

/**
 * Card surface. Default: #18171A with the gradient glow border (GlowCard look, no lift).
 * `plain` = quieter hairline card for secondary blocks.
 */
export function Card({ children, className = '', style, plain = false }: { children: ReactNode; className?: string; style?: CSSProperties; plain?: boolean }) {
  return (
    <div className={`${plain ? 'rounded-card border border-line bg-card/70' : 'pg-glow-card'} ${className}`} style={style}>
      {children}
    </div>
  );
}

export function Spinner({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`animate-spin ${className}`} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  variant?: 'primary' | 'light' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
};

/** The pill button as a real <button> with a loading state (same look as PillButton). */
export function Button({ loading, variant = 'primary', size = 'md', className = '', children, disabled, ...rest }: BtnProps) {
  return (
    <button {...rest} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`pg-btn pg-btn--${variant} pg-btn--${size} ${className}`}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

const TONE = {
  error: { box: 'border-danger/35 bg-danger/[0.07]', icon: 'text-danger' },
  success: { box: 'border-success/35 bg-success/[0.07]', icon: 'text-success' },
  info: { box: 'border-lavender/30 bg-lavender/[0.07]', icon: 'text-lavender' },
} as const;

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'info' | 'success'; children: ReactNode }) {
  const c = TONE[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm leading-relaxed ${c.box}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={`mt-0.5 shrink-0 ${c.icon}`} aria-hidden="true">
        {tone === 'success' ? <path d="M20 6L9 17l-5-5" /> : <><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></>}
      </svg>
      <div className="min-w-0 text-ink/85">{children}</div>
    </div>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: ReactNode;
  trailing?: ReactNode;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, error, hint, trailing, className = '', id, ...rest }, ref) {
  const autoId = useId();
  const fid = id ?? autoId;
  const msgId = `${fid}-msg`;
  return (
    <div className={className}>
      <label htmlFor={fid} className="pg-label">{label}</label>
      {/* dir (e.g. ltr for email/password) applies to the box too, so the trailing button sits at its end. */}
      <div className="relative" dir={rest.dir}>
        <input ref={ref} id={fid} {...rest}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          className={`pg-field ${error ? 'is-error' : ''} ${trailing ? 'pe-12' : ''}`} />
        {trailing && <div className="absolute inset-y-0 end-0 flex items-center pe-2">{trailing}</div>}
      </div>
      {error
        ? <p id={msgId} className="mt-1.5 text-xs text-danger">{error}</p>
        : hint ? <p id={msgId} className="mt-1.5 text-xs text-muted/80">{hint}</p> : null}
    </div>
  );
});

export function PasswordField(props: Omit<FieldProps, 'type' | 'trailing'>) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  return (
    <Field {...props} type={show ? 'text' : 'password'} dir="ltr"
      trailing={
        <button type="button" onClick={() => setShow(s => !s)} aria-pressed={show}
          aria-label={show ? t('auth.hide_password') : t('auth.show_password')}
          className="w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-white/[0.06] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
            {show && <path d="M3 3l18 18" />}
          </svg>
        </button>
      } />
  );
}

interface PhoneFieldProps {
  label: string;
  country: Country;
  onCountry: (c: Country) => void;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}

export function PhoneField({ label, country, onCountry, value, onChange, onBlur, error, required, disabled }: PhoneFieldProps) {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div>
      <label htmlFor={id} className="pg-label">{label}</label>
      {/* Phone numbers always read left-to-right, also in Arabic. */}
      <div dir="ltr" className={`pg-field-wrap ${error ? 'is-error' : ''}`}>
        <div className="relative shrink-0">
          <select aria-label={t('auth.country_code')} value={country.iso} disabled={disabled}
            onChange={e => { const c = COUNTRIES.find(x => x.iso === e.target.value); if (c) onCountry(c); }}
            className="appearance-none h-full w-[7.5rem] sm:w-[9.5rem] truncate bg-transparent ps-3.5 pe-7 py-3 text-base sm:text-sm text-ink focus:outline-none cursor-pointer border-e border-white/10 rounded-s-[14px]">
            {COUNTRIES.map(c => (
              <option key={c.iso} value={c.iso}>
                {c.flag} +{c.dial} {isAr ? c.ar : c.en}
              </option>
            ))}
          </select>
          <svg className="pointer-events-none absolute end-2.5 top-1/2 -translate-y-1/2 text-muted" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </div>
        <input id={id} type="tel" inputMode="tel" autoComplete="tel-national" required={required} disabled={disabled}
          value={value} onChange={e => onChange(e.target.value.replace(/[^\d\s-]/g, '').slice(0, 18))} onBlur={onBlur}
          placeholder="5X XXX XXXX"
          aria-invalid={error ? true : undefined} aria-describedby={error ? msgId : undefined}
          className="flex-1 min-w-0 bg-transparent px-3.5 py-3 text-ink text-base sm:text-sm focus:outline-none" />
      </div>
      {error && <p id={msgId} className="mt-1.5 text-xs text-danger">{error}</p>}
    </div>
  );
}

const STATUS_TONE = {
  done: 'text-success border-success/35 bg-success/10',
  bad: 'text-danger border-danger/35 bg-danger/10',
  wait: 'text-lavender border-lavender/35 bg-lavender/10',
} as const;

export function StatusPill({ status }: { status: string }) {
  const { t } = useTranslation();
  const s = status.toLowerCase();
  const tone = isPaid(s) || s === 'active' ? 'done' : isFailed(s) ? 'bad' : 'wait';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ${STATUS_TONE[tone]}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
      {t(`status.${s}`, { defaultValue: status })}
    </span>
  );
}

/** Page-load entrance (CSS .pg-rise). `delay` in seconds, for staggering blocks. */
export function FadeIn({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <div className={`pg-rise ${className}`} style={delay ? { ['--d' as string]: `${Math.round(delay * 1000)}ms` } : undefined}>
      {children}
    </div>
  );
}

/** Label / value row for summaries (checkout ticket, payment result). */
export function Row({ label, children, strong = false }: { label: ReactNode; children: ReactNode; strong?: boolean }) {
  return (
    <div className="flex justify-between items-baseline gap-4">
      <dt className={strong ? 'text-ink font-medium' : 'text-muted'}>{label}</dt>
      <dd className={`text-end ${strong ? 'text-ink' : 'text-ink/90'}`}>{children}</dd>
    </div>
  );
}
