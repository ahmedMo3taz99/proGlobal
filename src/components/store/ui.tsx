// Shared building blocks for the storefront pages (auth, checkout, account).
// Same vocabulary as the rest of the site: #050309 ground, #0E0C12 glass
// cards, #26232E hairlines, purple primary, cyan for "live" signals.
import { forwardRef, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { COUNTRIES, type Country } from '../../data/countries';
import { isFailed, isPaid } from '../../lib/store';

export function PageShell({ children, width = 'max-w-6xl' }: { children: ReactNode; width?: string }) {
  // overflow-clip, not hidden: a hidden box can still be scrolled sideways by focus() in RTL.
  return (
    <div className="relative bg-[#050309] min-h-screen overflow-clip">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute inset-0"
          style={{
            backgroundImage: 'linear-gradient(rgba(125, 36, 241,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(125, 36, 241,0.035) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
            maskImage: 'radial-gradient(ellipse at 50% 0%, #000 30%, transparent 75%)',
            WebkitMaskImage: 'radial-gradient(ellipse at 50% 0%, #000 30%, transparent 75%)',
          }} />
        <div className="absolute w-[620px] h-[620px] rounded-full -top-72 -start-48 bg-[radial-gradient(circle,rgba(125, 36, 241,0.10)_0%,transparent_70%)] blur-[80px]" />
        <div className="absolute w-[520px] h-[520px] rounded-full top-1/3 -end-56 bg-[radial-gradient(circle,rgba(165, 124, 251,0.06)_0%,transparent_70%)] blur-[80px]" />
      </div>
      <div className={`relative ${width} mx-auto px-4 sm:px-6 md:px-12 pt-28 sm:pt-32 pb-20`}>
        {children}
      </div>
    </div>
  );
}

export function Eyebrow({ children, color = '#7D24F1' }: { children: ReactNode; color?: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 mb-5 font-body text-[11px] tracking-[0.15em] rtl:tracking-normal uppercase border"
      style={{ color, borderColor: color + '40', background: color + '14' }}>
      <span className="blink-dot w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      {children}
    </span>
  );
}

export function Card({ children, className = '', style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`bg-[#0E0C12]/90 backdrop-blur-sm border border-[#26232E] rounded-2xl sm:rounded-3xl ${className}`} style={style}>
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

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; variant?: 'primary' | 'ghost'; accent?: string };

export function Button({ loading, variant = 'primary', accent, className = '', children, disabled, style, ...rest }: BtnProps) {
  const base = 'relative inline-flex items-center justify-center gap-2 font-body font-bold text-sm rounded-xl px-6 py-3.5 transition-all duration-300 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A57CFB]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050309]';
  const look = variant === 'primary'
    ? (accent ? 'text-[#050309] hover:brightness-110 disabled:opacity-50' : 'bg-[#7D24F1] text-[#050309] hover:bg-[#F5F3FA] disabled:opacity-50 disabled:hover:bg-[#7D24F1]')
    : 'border border-[#26232E] text-[#F5F3FA]/70 hover:border-[#7D24F1]/50 hover:text-[#F5F3FA] disabled:opacity-40';
  return (
    <button {...rest} disabled={disabled || loading} aria-busy={loading || undefined}
      className={`${base} ${look} ${className}`}
      style={variant === 'primary' && accent ? { background: accent, ...style } : style}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'info' | 'success'; children: ReactNode }) {
  const c = tone === 'error' ? '#FF4D6D' : tone === 'success' ? '#22C55E' : '#A57CFB';
  return (
    <div role={tone === 'error' ? 'alert' : 'status'}
      className="flex items-start gap-2.5 rounded-xl border px-4 py-3 font-body text-sm leading-relaxed"
      style={{ borderColor: c + '45', background: c + '0F', color: c }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="mt-0.5 shrink-0" aria-hidden="true">
        {tone === 'success' ? <path d="M20 6L9 17l-5-5" /> : <><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></>}
      </svg>
      <div className="min-w-0 text-[#F5F3FA]/80">{children}</div>
    </div>
  );
}

const inputBase = 'pg-input w-full bg-[#050309] border rounded-xl px-4 py-3 text-[#F5F3FA] font-body text-base sm:text-sm placeholder:text-[#F5F3FA]/25 focus:outline-none transition-colors disabled:opacity-50';
const inputOk = 'border-[#26232E] focus:border-[#7D24F1]/60';
const inputErr = 'border-[#FF4D6D]/60 focus:border-[#FF4D6D]';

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
      <label htmlFor={fid} className="block font-body text-[11px] text-[#F5F3FA]/45 uppercase tracking-wider rtl:tracking-normal mb-2">{label}</label>
      {/* dir (e.g. ltr for email/password) applies to the box too, so the trailing button sits at its end. */}
      <div className="relative" dir={rest.dir}>
        <input ref={ref} id={fid} {...rest}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          className={`${inputBase} ${error ? inputErr : inputOk} ${trailing ? 'pe-12' : ''}`} />
        {trailing && <div className="absolute inset-y-0 end-0 flex items-center pe-2">{trailing}</div>}
      </div>
      {error
        ? <p id={msgId} className="mt-1.5 font-body text-[11px] text-[#FF4D6D]">{error}</p>
        : hint ? <p id={msgId} className="mt-1.5 font-body text-[11px] text-[#F5F3FA]/35">{hint}</p> : null}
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
          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#F5F3FA]/40 hover:text-[#F5F3FA] transition-colors cursor-pointer">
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
      <label htmlFor={id} className="block font-body text-[11px] text-[#F5F3FA]/45 uppercase tracking-wider rtl:tracking-normal mb-2">{label}</label>
      {/* Phone numbers always read left-to-right, also in Arabic. */}
      <div dir="ltr" className={`pg-input-wrap flex min-h-[48px] rounded-xl border bg-[#050309] transition-colors focus-within:border-[#7D24F1]/60 ${error ? 'border-[#FF4D6D]/60' : 'border-[#26232E]'}`}>
        <div className="relative shrink-0">
          <select aria-label={t('auth.country_code')} value={country.iso} disabled={disabled}
            onChange={e => { const c = COUNTRIES.find(x => x.iso === e.target.value); if (c) onCountry(c); }}
            className="appearance-none h-full w-[7.5rem] sm:w-[9.5rem] truncate bg-transparent ps-3 pe-7 py-3 font-body text-base sm:text-sm text-[#F5F3FA] focus:outline-none cursor-pointer border-e border-[#26232E] rounded-s-xl">
            {COUNTRIES.map(c => (
              <option key={c.iso} value={c.iso} className="bg-[#0E0C12]">
                {c.flag} +{c.dial} {isAr ? c.ar : c.en}
              </option>
            ))}
          </select>
          <svg className="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 text-[#F5F3FA]/40" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </div>
        <input id={id} type="tel" inputMode="tel" autoComplete="tel-national" required={required} disabled={disabled}
          value={value} onChange={e => onChange(e.target.value.replace(/[^\d\s-]/g, '').slice(0, 18))} onBlur={onBlur}
          placeholder="5X XXX XXXX"
          aria-invalid={error ? true : undefined} aria-describedby={error ? msgId : undefined}
          className="flex-1 min-w-0 bg-transparent px-3 py-3 text-[#F5F3FA] font-body text-base sm:text-sm placeholder:text-[#F5F3FA]/25 focus:outline-none" />
      </div>
      {error && <p id={msgId} className="mt-1.5 font-body text-[11px] text-[#FF4D6D]">{error}</p>}
    </div>
  );
}

export function OtpField({ value, onChange, label, error, disabled }: { value: string; onChange: (v: string) => void; label: string; error?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block font-body text-[11px] text-[#F5F3FA]/45 uppercase tracking-wider rtl:tracking-normal mb-2">{label}</label>
      <div className="relative" dir="ltr">
        <input id={id} value={value} disabled={disabled} autoFocus
          onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6}
          aria-invalid={error ? true : undefined}
          placeholder="••••••"
          className={`${inputBase} ${error ? inputErr : inputOk} text-center font-mono font-bold !text-2xl tracking-[0.6em] ps-[0.6em] py-4`} />
        {/* Progress hairline: fills in cyan as digits arrive. */}
        <div className="pointer-events-none absolute bottom-2 inset-x-8 h-px bg-[#26232E] overflow-hidden rounded-full" aria-hidden="true">
          <div className="h-full bg-[#A57CFB] transition-[width] duration-300" style={{ width: `${(value.length / 6) * 100}%` }} />
        </div>
      </div>
      {error && <p className="mt-1.5 font-body text-[11px] text-[#FF4D6D]">{error}</p>}
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const { t } = useTranslation();
  const s = status.toLowerCase();
  const done = isPaid(s) || s === 'active';
  const bad = isFailed(s);
  const c = done ? '#22C55E' : bad ? '#FF4D6D' : '#F5C542';
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-body text-[10px] font-semibold uppercase tracking-wider rtl:tracking-normal whitespace-nowrap"
      style={{ color: c, borderColor: c + '40', background: c + '12' }}>
      <span className="w-1 h-1 rounded-full" style={{ background: c }} />
      {t(`status.${s}`, { defaultValue: status })}
    </span>
  );
}

export function FadeIn({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}
