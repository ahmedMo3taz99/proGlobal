import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { COINS, lookupCurrency, networkLabel, type CoinDef, type FeeLevel } from '../../lib/cryptoNetworks';
import type { CoinCode } from './PaymentMarks';
import { CoinIcon } from './PaymentMarks';

const FEE_TONE: Record<FeeLevel, string> = {
  low: 'border-success/30 bg-success/[0.08] text-success',
  medium: 'border-lavender/30 bg-lavender/[0.08] text-lavender',
  high: 'border-warn/30 bg-warn/[0.08] text-warn',
};

function Check({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

/** Numbered node on the vertical rail; turns into a check once the step is done. */
function StepNode({ n, done, active, last, title, aside, children }: {
  n: number; done: boolean; active: boolean; last?: boolean; title: string; aside?: ReactNode; children: ReactNode;
}) {
  return (
    <li className="relative ps-11 sm:ps-12">
      {!last && <span aria-hidden="true" className={`absolute start-[15px] top-9 bottom-0 w-px transition-colors duration-500 ${done ? 'bg-primary/70' : 'bg-white/10'}`} />}
      <span aria-hidden="true"
        className={`absolute start-0 top-0 flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors duration-300 ${
          done ? 'border-primary bg-primary text-white' : active ? 'border-lavender bg-primary/20 text-lavender shadow-[0_0_0_4px_rgb(var(--pg-primary)/0.18)]' : 'border-white/15 bg-surface text-muted'}`}>
        {done ? <Check className="h-3.5 w-3.5" /> : n}
      </span>
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3.5">
        <h3 className={`text-sm font-medium ${active || done ? 'text-ink' : 'text-muted'}`}>{title}</h3>
        {aside}
      </div>
      <div className={last ? '' : 'pb-7'}>{children}</div>
    </li>
  );
}

interface Props {
  /** Selected API currency code (e.g. USDT_TRC20) or null. */
  value: string | null;
  onChange: (code: string | null) => void;
  error?: string;
  disabled?: boolean;
}

/**
 * Exchange-style crypto picker: 1 · choose the coin, 2 · choose its transfer network.
 * Both lists are native radio groups (arrow keys move within a group, Tab moves between them).
 * The value is still one API currency code, exactly as before.
 */
export default function CryptoPicker({ value, onChange, error, disabled }: Props) {
  const { t } = useTranslation();
  const uid = useId();
  const initial = lookupCurrency(value);
  const [coinCode, setCoinCode] = useState<CoinCode | null>(initial?.coin.coin ?? null);
  const [query, setQuery] = useState('');
  const coinGroup = useRef<HTMLDivElement>(null);

  const coin: CoinDef | null = COINS.find(c => c.coin === coinCode) ?? null;
  const network = coin?.networks.find(n => n.code === value) ?? null;

  const q = query.trim().toLowerCase();
  const shown = useMemo(() => COINS.filter(c => !q
    || c.coin.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    || c.networks.some(n => `${n.chain} ${n.standard ?? ''}`.toLowerCase().includes(q))), [q]);

  const pickCoin = (c: CoinDef) => {
    setCoinCode(c.coin);
    // One network: selected for the customer (still shown), as exchanges do.
    onChange(c.networks.length === 1 ? c.networks[0].code : (c.networks.some(n => n.code === value) ? value : null));
  };

  const backToCoins = () => {
    setQuery('');
    requestAnimationFrame(() => {
      const el = coinGroup.current?.querySelector<HTMLInputElement>('input:checked') ?? coinGroup.current?.querySelector<HTMLInputElement>('input');
      el?.focus();
      el?.closest('label')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  };

  const errId = `${uid}-err`;

  return (
    <div className="pg-rise mt-6">
      <ol className="list-none">
        {/* ---------- 1 · Coin */}
        <StepNode n={1} done={!!coin} active={!coin} title={t('cpay.step_coin')}
          aside={coin && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted" dir="ltr">
              <CoinIcon code={coin.coin} className="h-4 w-4" /> <span className="text-ink">{coin.coin}</span> {coin.name}
            </span>
          )}>
          <div className="relative mb-3">
            <label htmlFor={`${uid}-q`} className="sr-only">{t('cpay.search_label')}</label>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
              className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted">
              <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
            </svg>
            <input id={`${uid}-q`} type="search" value={query} onChange={e => setQuery(e.target.value.slice(0, 30))} disabled={disabled}
              placeholder={t('cpay.search_placeholder')} autoComplete="off" spellCheck={false} enterKeyHint="search"
              onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
              className="pg-field !min-h-[44px] !py-2.5 ps-10" />
          </div>
          <div ref={coinGroup} role="radiogroup" aria-label={t('cpay.step_coin')}
            aria-invalid={error && !coin ? true : undefined} aria-describedby={error && !coin ? errId : undefined}
            className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {shown.map(c => {
              const on = c.coin === coinCode;
              return (
                <label key={c.coin} className={`pg-option relative flex items-center gap-2.5 ps-3 pe-5 py-2.5 ${on ? 'is-on' : ''} ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
                  <input type="radio" name={`${uid}-coin`} value={c.coin} checked={on} onChange={() => pickCoin(c)} disabled={disabled}
                    className="sr-only" aria-label={`${c.name} (${c.coin})`} />
                  <CoinIcon code={c.coin} className="h-8 w-8" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-ink leading-tight">{c.coin}</span>
                    <span className="block truncate text-[11px] text-muted leading-tight mt-0.5">{c.name}</span>
                  </span>
                  <span aria-hidden="true"
                    className={`absolute top-1.5 end-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white ring-2 ring-surface transition-all duration-300 ${on ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}>
                    <Check className="h-2.5 w-2.5" />
                  </span>
                </label>
              );
            })}
          </div>
          {shown.length === 0 && (
            <p className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-center text-xs text-muted" role="status">
              {t('cpay.no_results', { q: query.trim() })}
            </p>
          )}
        </StepNode>

        {/* ---------- 2 · Network */}
        <StepNode n={2} last done={!!network} active={!!coin && !network} title={t('cpay.step_network')}
          aside={coin && (
            <button type="button" onClick={backToCoins} disabled={disabled}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 -me-2 text-xs text-lavender hover:text-ink transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lavender/60">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="rtl:-scale-x-100">
                <path d="M15 18l-6-6 6-6" />
              </svg>
              {t('cpay.change_coin')}
            </button>
          )}>
          {!coin ? (
            <p className="rounded-2xl border border-dashed border-white/10 px-4 py-4 text-xs text-muted">{t('cpay.pick_coin_first')}</p>
          ) : (
            <div key={coin.coin} className="pg-step-in">
              <div role="radiogroup" aria-label={t('cpay.networks_for', { coin: coin.coin })}
                aria-describedby={`${uid}-warn${error ? ` ${errId}` : ''}`} aria-invalid={error ? true : undefined}
                className="flex flex-col gap-2">
                {coin.networks.map(n => {
                  const on = n.code === value;
                  return (
                    <label key={n.code} className={`pg-option relative flex items-center gap-3 px-3.5 py-3 ${on ? 'is-on' : ''} ${disabled ? 'pointer-events-none opacity-60' : ''}`}>
                      <input type="radio" name={`${uid}-net`} value={n.code} checked={on} onChange={() => onChange(n.code)} disabled={disabled}
                        className="sr-only"
                        aria-label={`${networkLabel(n)}${n.recommended ? `, ${t('cpay.recommended')}` : ''}, ${t('cpay.arrival')} ${t(`cpay.eta.${n.eta}`)}, ${t(`cpay.fee_${n.fee}`)}`} />
                      <span aria-hidden="true"
                        className={`h-[18px] w-[18px] shrink-0 rounded-full border flex items-center justify-center transition-colors ${on ? 'border-lavender bg-primary' : 'border-white/25'}`}>
                        {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                      </span>
                      <CoinIcon code={n.icon} className="h-8 w-8" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-sm font-medium text-ink" dir="ltr">{networkLabel(n)}</span>
                          {n.recommended && (
                            <span className="rounded-full bg-success/15 px-2 py-[2px] text-[10px] font-medium text-success">{t('cpay.recommended')}</span>
                          )}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
                            {t('cpay.arrival')} <bdi>{t(`cpay.eta.${n.eta}`)}</bdi>
                          </span>
                          <span className={`rounded-full border px-1.5 py-px text-[10px] ${FEE_TONE[n.fee]}`}>{t(`cpay.fee_${n.fee}`)}</span>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {coin.networks.length === 1 && (
                <p className="mt-2 text-[11px] text-muted">{t('cpay.one_network', { coin: coin.coin })}</p>
              )}
              <p id={`${uid}-warn`} className="mt-3 flex items-start gap-2 rounded-xl border border-warn/25 bg-warn/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-ink/80">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mt-px shrink-0 text-warn" aria-hidden="true">
                  <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" />
                </svg>
                {t('cpay.net_warning')}
              </p>
            </div>
          )}
          {error && <p id={errId} className="mt-2 text-xs text-danger" role="alert">{error}</p>}
        </StepNode>
      </ol>
    </div>
  );
}
