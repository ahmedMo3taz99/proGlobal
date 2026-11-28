// Dashboard building blocks on top of the design system (DESIGN.md):
// panels, KPI tiles, the days-left ring, skeletons, empty/error states,
// filter chips and the side drawer.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PillButton } from '../../components/ui';
import { Icon, type IconName } from './icons';
import { methodKey } from './model';

// ---------------------------------------------------------------- page header

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7 lg:mb-9 pg-rise">
      <div className="min-w-0">
        <h1 className="pg-display text-[1.75rem] sm:text-4xl text-ink">{title}</h1>
        {sub && <p className="mt-2 text-sm text-muted max-w-xl leading-relaxed">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2.5 shrink-0">{actions}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- panel

/** Section card: #18171A with the gradient glow border. */
export function Panel({ title, action, children, className = '', bodyClass = 'p-5 sm:p-6', as = 'section', labelId }: {
  title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClass?: string; as?: 'section' | 'div'; labelId?: string;
}) {
  const autoId = useId();
  const hid = labelId ?? autoId;
  const Tag = as;
  return (
    <Tag className={`pg-glow-card ${className}`} aria-labelledby={title ? hid : undefined}>
      {title && (
        <header className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5">
          <h2 id={hid} className="text-[15px] font-medium text-ink">{title}</h2>
          {action}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </Tag>
  );
}

export function PanelLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-xs font-medium text-lavender hover:text-ink transition-colors rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60 px-1 -mx-1">
      {children}<Icon name="chevron" size={14} />
    </Link>
  );
}

// ---------------------------------------------------------------- KPI

export function Kpi({ icon, label, value, hint, accent, children }: {
  icon: IconName; label: string; value: ReactNode; hint?: ReactNode; accent?: boolean; children?: ReactNode;
}) {
  return (
    <div className={`pg-glow-card ${accent ? 'pg-glow-card--solid' : ''} p-4 sm:p-5 flex flex-col min-w-0`}>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-xs ${accent ? 'text-white/85' : 'text-muted'} truncate`}>{label}</p>
        <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${accent ? 'bg-white/15 text-white' : 'bg-primary/15 text-lavender'}`}>
          <Icon name={icon} size={16} />
        </span>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <p className={`text-[1.75rem] sm:text-[2rem] leading-none font-medium tabular-nums ${accent ? 'text-white' : 'text-lavender'}`} dir="ltr">{value}</p>
        {children}
      </div>
      {hint && <p className={`mt-2.5 text-[11px] sm:text-xs truncate ${accent ? 'text-white/80' : 'text-muted/90'}`}>{hint}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- ring

/** Days-left ring: the arc shows the share of the period still remaining. */
export function DaysRing({ remaining, total, size = 76, label, stroke = 6 }: {
  remaining: number | null; total: number | null; size?: number; label: string; stroke?: number;
}) {
  const { t } = useTranslation();
  const gid = useId().replace(/:/g, '');
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const share = remaining != null && total ? Math.min(1, Math.max(0, remaining / total)) : 0;
  const low = remaining != null && remaining <= 7;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={`ring-${gid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={low ? '#FF5C7A' : '#7D24F1'} />
            <stop offset="100%" stopColor={low ? '#FFB4C2' : '#C8B0FF'} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={`url(#ring-${gid})`} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - share)} className="pg-dash-ring" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none" aria-hidden="true">
        <span className={`text-lg font-medium tabular-nums ${low ? 'text-danger' : 'text-ink'}`}>{remaining ?? '—'}</span>
        <span className="text-[10px] text-muted mt-1">{t('dashboard.common.days', { count: remaining ?? 0 })}</span>
      </div>
    </div>
  );
}

/** Thin progress bar (period used). */
export function PeriodBar({ used, label }: { used: number; label: string }) {
  const pct = Math.round(used * 100);
  return (
    <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full w-full rounded-full bg-gradient-to-r from-primary to-lavender rtl:bg-gradient-to-l origin-left rtl:origin-right pg-dash-bar"
        style={{ transform: `scaleX(${used})` }} />
    </div>
  );
}

// ---------------------------------------------------------------- avatar

export function Avatar({ name, src, size = 40, className = '' }: { name?: string | null; src?: string | null; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [src]);
  const initial = (name?.trim()?.[0] ?? '•').toUpperCase();
  return (
    <span className={`relative inline-flex rounded-full p-px bg-gradient-to-br from-light via-lavender to-primary shrink-0 ${className}`}
      style={{ width: size, height: size }} aria-hidden="true">
      {src && !broken
        ? <img src={src} alt="" className="w-full h-full rounded-full object-cover bg-card" onError={() => setBroken(true)} />
        : <span className="w-full h-full rounded-full bg-card flex items-center justify-center font-medium text-ink" style={{ fontSize: size * 0.4 }}>{initial}</span>}
    </span>
  );
}

// ---------------------------------------------------------------- skeleton

export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={`pg-skeleton block rounded-xl ${className}`} aria-hidden="true" />;
}

/** Block of skeleton rows that announces loading once to screen readers. */
export function LoadingBlock({ rows = 3, className = '' }: { rows?: number; className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={`flex flex-col gap-3 ${className}`} role="status" aria-label={t('dashboard.common.loading')}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="w-10 h-10 !rounded-full shrink-0" />
          <div className="flex-1 flex flex-col gap-2"><Skeleton className="h-3 w-2/3" /><Skeleton className="h-2.5 w-1/3" /></div>
          <Skeleton className="h-6 w-16 !rounded-full" />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- empty / error

export function EmptyState({ icon = 'spark', title, body, action, compact = false }: {
  icon?: IconName; title: string; body?: string; action?: ReactNode; compact?: boolean;
}) {
  return (
    <div className={`relative flex flex-col items-center text-center ${compact ? 'py-8 px-4' : 'py-14 px-6'}`}>
      <span className="relative w-14 h-14 rounded-full flex items-center justify-center bg-primary/15 text-lavender mb-4">
        <span className="absolute inset-0 rounded-full shadow-[0_0_40px_6px_rgba(125,36,241,0.35)]" aria-hidden="true" />
        <Icon name={icon} size={24} />
      </span>
      <p className="text-base font-medium text-ink">{title}</p>
      {body && <p className="mt-1.5 text-sm text-muted max-w-sm leading-relaxed">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function BrowseCta() {
  const { t } = useTranslation();
  return <PillButton to="/bots" variant="light" arrow>{t('dashboard.common.browse_bots')}</PillButton>;
}

export function ErrorState({ message, onRetry, compact = false }: { message?: string; onRetry?: () => void; compact?: boolean }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  return (
    <div role="alert" className={`flex flex-col items-center text-center ${compact ? 'py-8 px-4' : 'py-14 px-6'}`}>
      <span className="w-12 h-12 rounded-full flex items-center justify-center bg-danger/10 text-danger mb-4"><Icon name="alert" size={22} /></span>
      <p className="text-base font-medium text-ink">{t('dashboard.common.error_title')}</p>
      <p className="mt-1.5 text-sm text-muted max-w-sm">{message || t('dashboard.common.error_body')}</p>
      {onRetry && (
        <button type="button" disabled={busy}
          onClick={async () => { setBusy(true); try { await onRetry(); } finally { setBusy(false); } }}
          className="pg-btn pg-btn--outline pg-btn--sm mt-5">
          <Icon name="refresh" size={15} className={busy ? 'animate-spin' : ''} />{t('dashboard.common.retry')}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- filter chips

export function FilterChips<K extends string>({ value, onChange, options, label }: {
  value: K; onChange: (k: K) => void; options: { key: K; label: string; count?: number }[]; label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-2 overflow-x-auto pg-no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
      {options.map(o => {
        const on = o.key === value;
        return (
          <button key={o.key} type="button" aria-pressed={on} onClick={() => onChange(o.key)}
            className={`pg-chip ${on ? 'pg-chip--active' : 'hover:border-lavender/50 hover:text-ink'} !py-1.5 !px-3.5 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60`}>
            {o.label}
            {o.count !== undefined && (
              <span className={`tabular-nums text-[11px] rounded-full px-1.5 min-w-[1.25rem] text-center ${on ? 'bg-white/20' : 'bg-white/[0.07] text-muted'}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- drawer

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

/** Panel sliding in from the inline end (mirrors in RTL); traps focus, Escape closes. */
export function Drawer({ open, onClose, title, children, footer }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const hid = useId();

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    const tm = window.setTimeout(() => ref.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      const els = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(tm);
      document.removeEventListener('keydown', onKey);
      root.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80]">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] pg-fade-in" onClick={onClose} aria-hidden="true" />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={hid}
        className="pg-dash-drawer absolute inset-y-0 end-0 w-full sm:w-[440px] max-w-full bg-surface border-s border-line flex flex-col shadow-[0_0_80px_-10px_rgba(125,36,241,0.35)]">
        <header className="flex items-center justify-between gap-3 px-5 h-16 border-b border-line shrink-0">
          <h2 id={hid} className="text-base font-medium text-ink truncate">{title}</h2>
          <button type="button" onClick={onClose} data-autofocus aria-label={t('dashboard.common.close')}
            className="w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-white/[0.06] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <footer className="shrink-0 border-t border-line px-5 py-4 flex flex-wrap gap-2.5">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

// ---------------------------------------------------------------- misc

/** Label / value pair for detail lists. */
export function Detail({ label, children, ltr = false }: { label: string; children: ReactNode; ltr?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 border-b border-line last:border-0">
      <dt className="text-xs text-muted shrink-0">{label}</dt>
      <dd className="text-sm text-ink/90 text-end min-w-0 break-words">{ltr ? <bdi dir="ltr">{children}</bdi> : children}</dd>
    </div>
  );
}

/** Toast-like inline status line for forms. */
export function useFlash(ms = 3500) {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    if (!msg) return;
    const id = window.setTimeout(() => setMsg(''), ms);
    return () => window.clearTimeout(id);
  }, [msg, ms]);
  return [msg, setMsg] as const;
}

// ---------------------------------------------------------------- notification / method

const KIND: Record<string, { icon: IconName; cls: string }> = {
  success: { icon: 'check', cls: 'bg-success/10 text-success border-success/25' },
  warning: { icon: 'clock', cls: 'bg-[#FFB547]/10 text-[#FFB547] border-[#FFB547]/25' },
  error: { icon: 'alert', cls: 'bg-danger/10 text-danger border-danger/25' },
  info: { icon: 'info', cls: 'bg-primary/12 text-lavender border-primary/25' },
};

export function NotificationIcon({ kind }: { kind?: string }) {
  const k = KIND[kind ?? 'info'] ?? KIND.info;
  return (
    <span className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${k.cls}`} aria-hidden="true">
      <Icon name={k.icon} size={18} />
    </span>
  );
}


export function MethodLabel({ method }: { method: string | null | undefined }) {
  const { t } = useTranslation();
  const k = methodKey(method);
  if (!k) return <span className="text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon name={k === 'crypto' ? 'spark' : 'wallet'} size={14} className="text-lavender/80" />
      {method === 'tap' ? 'Tap' : t(`dashboard.orders.method_${k}`)}
    </span>
  );
}

