import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { COINS, networkLabel, type CoinDef, type FeeLevel } from '../../lib/cryptoNetworks';
import { CoinIcon } from './PaymentMarks';

const FEE_TONE: Record<FeeLevel, string> = {
  low: 'border-success/30 bg-success/[0.08] text-success',
  medium: 'border-lavender/30 bg-lavender/[0.08] text-lavender',
  high: 'border-warn/30 bg-warn/[0.08] text-warn',
};

function Chevron({ className = '' }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 rtl:-scale-x-100 ${className}`}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function WarnIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-warn ${className}`} aria-hidden="true">
      <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" />
    </svg>
  );
}

/**
 * Exchange-style coin list with search. Choosing a coin is navigation (one row = one link
 * to that coin's network page), so the rows are links, not radios: Tab moves, Enter opens.
 */
export function CoinList({ hrefFor, current }: { hrefFor: (c: CoinDef) => string; current?: string | null }) {
  const { t } = useTranslation();
  const uid = useId();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => COINS.filter(c => !q
    || c.coin.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    || c.networks.some(n => `${n.chain} ${n.standard ?? ''}`.toLowerCase().includes(q))), [q]);

  return (
    <div>
      <div className="relative mb-4">
        <label htmlFor={`${uid}-q`} className="sr-only">{t('cpay.search_label')}</label>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted">
          <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
        </svg>
        <input id={`${uid}-q`} type="search" value={query} onChange={e => setQuery(e.target.value.slice(0, 30))}
          placeholder={t('cpay.search_placeholder')} autoComplete="off" spellCheck={false} enterKeyHint="search"
          aria-controls={`${uid}-list`}
          className="pg-field ps-10" />
      </div>
      <ul id={`${uid}-list`} aria-label={t('cpay.step_coin')} className="list-none grid grid-cols-1 sm:grid-cols-2 gap-2.5 pg-enter-stagger">
        {shown.map(c => {
          const on = current?.toUpperCase() === c.coin;
          return (
            <li key={c.coin}>
              <Link to={hrefFor(c)} aria-current={on ? 'true' : undefined}
                className={`pg-option group flex items-center gap-3.5 px-4 py-3.5 min-h-[68px] focus-visible:outline-none ${on ? 'is-on' : ''}`}>
                <CoinIcon code={c.coin} className="h-9 w-9" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium text-ink leading-tight">{c.coin}</span>
                  <span className="block truncate text-xs text-muted mt-0.5">{c.name}</span>
                </span>
                <span className="flex items-center -space-x-1.5" dir="ltr" aria-hidden="true">
                  {c.networks.map(n => <span key={n.code} className="rounded-full ring-2 ring-surface"><CoinIcon code={n.icon} className="h-4 w-4" /></span>)}
                </span>
                <span className="text-[11px] text-muted whitespace-nowrap">{t('cpay.network_count', { count: c.networks.length })}</span>
                <Chevron className="text-muted transition-transform duration-300 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
              </Link>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && (
        <p className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-muted" role="status">
          {t('cpay.no_results', { q: query.trim() })}
        </p>
      )}
    </div>
  );
}

/** One coin's transfer networks as a native radio group, plus the same-network warning. */
export function NetworkList({ coin, value, onChange, error, disabled }: {
  coin: CoinDef; value: string | null; onChange: (code: string) => void; error?: string; disabled?: boolean;
}) {
  const { t } = useTranslation();
  const uid = useId();
  const errId = `${uid}-err`;
  return (
    <div>
      <div role="radiogroup" aria-label={t('cpay.networks_for', { coin: coin.coin })}
        aria-describedby={`${uid}-warn${error ? ` ${errId}` : ''}`} aria-invalid={error ? true : undefined}
        className="flex flex-col gap-2.5 pg-enter-stagger">
        {coin.networks.map(n => {
          const on = n.code === value;
          return (
            <label key={n.code} className={`pg-option relative flex items-center gap-3.5 px-4 py-4 ${on ? 'is-on' : ''} ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
              <input type="radio" name={`${uid}-net`} value={n.code} checked={on} onChange={() => onChange(n.code)} disabled={disabled}
                className="sr-only"
                aria-label={`${networkLabel(n)}${n.recommended ? `, ${t('cpay.recommended')}` : ''}, ${t('cpay.arrival')} ${t(`cpay.eta.${n.eta}`)}, ${t(`cpay.fee_${n.fee}`)}`} />
              <span aria-hidden="true"
                className={`h-5 w-5 shrink-0 rounded-full border flex items-center justify-center transition-colors ${on ? 'border-lavender bg-primary' : 'border-white/25'}`}>
                {on && <span className="h-2 w-2 rounded-full bg-white" />}
              </span>
              <CoinIcon code={n.icon} className="h-9 w-9" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-[15px] font-medium text-ink" dir="ltr">{networkLabel(n)}</span>
                  {n.recommended && (
                    <span className="rounded-full bg-success/15 px-2 py-[2px] text-[10px] font-medium text-success">{t('cpay.recommended')}</span>
                  )}
                </span>
                <span className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                    {t('cpay.arrival')} <bdi>{t(`cpay.eta.${n.eta}`)}</bdi>
                  </span>
                  <span className={`rounded-full border px-2 py-px text-[10px] ${FEE_TONE[n.fee]}`}>{t(`cpay.fee_${n.fee}`)}</span>
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {coin.networks.length === 1 && <p className="mt-2.5 text-xs text-muted">{t('cpay.one_network', { coin: coin.coin })}</p>}
      <p id={`${uid}-warn`} className="mt-4 flex items-start gap-2.5 rounded-2xl border border-warn/30 bg-warn/[0.07] px-4 py-3 text-xs leading-relaxed text-ink/85">
        <WarnIcon className="mt-px h-4 w-4" />
        {t('cpay.net_warning')}
      </p>
      {error && <p id={errId} className="mt-2.5 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}
