// Searchable country / dial-code picker used by PhoneField.
// A button in the phone box opens a listbox panel with a search input
// (name in Arabic or English, ISO code, or dial code). Keyboard: ↑/↓, Enter, Esc.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { COUNTRIES, matchesCountry, type Country } from '../../data/countries';

interface Props {
  country: Country;
  onCountry: (c: Country) => void;
  disabled?: boolean;
  /** id prefix shared with the phone input, for aria wiring. */
  id: string;
}

export function useCountryPicker({ country, onCountry, disabled, id }: Props) {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === 'ar';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const list = useMemo(() => COUNTRIES.filter(c => matchesCountry(c, query)), [query]);
  const name = (c: Country) => (isAr ? c.ar : c.en);

  // Open: focus search, highlight the current country.
  useEffect(() => {
    if (!open) return;
    setQuery('');
    const i = COUNTRIES.findIndex(c => c.iso === country.iso);
    setActive(i < 0 ? 0 : i);
    requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setActive(0); }, [query]);

  // Keep the highlighted row visible.
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open, list]);

  // Close on outside click.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const choose = (c: Country) => {
    onCountry(c);
    setOpen(false);
    requestAnimationFrame(() => buttonRef.current?.focus());
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (list[active]) choose(list[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); setOpen(false); buttonRef.current?.focus(); }
  };

  const listId = `${id}-countries`;

  const button = (
    <button ref={buttonRef} type="button" disabled={disabled}
      aria-label={`${t('auth.country_code')}: ${name(country)} +${country.dial}`}
      aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
      onClick={() => setOpen(o => !o)}
      onKeyDown={e => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }}
      className="shrink-0 h-full flex items-center gap-2 ps-3.5 pe-3 py-3 text-base sm:text-sm text-ink border-e border-white/10 rounded-s-[14px] cursor-pointer hover:bg-white/[0.03] focus-visible:outline-none focus-visible:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-60">
      <span className="text-lg leading-none" aria-hidden="true">{country.flag}</span>
      <span className="tabular-nums">+{country.dial}</span>
      <svg className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
  );

  const panel = open ? (
    <div ref={panelRef} dir={isAr ? 'rtl' : 'ltr'}
      className="pg-pop-in absolute z-50 top-full mt-2 inset-x-0 rounded-[18px] border border-white/10 bg-card shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8),0_0_0_1px_rgba(125,36,241,0.18)] overflow-hidden">
      <div className="p-2 border-b border-white/[0.06]">
        <div className="relative">
          <svg className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input ref={searchRef} type="search" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={onKey}
            placeholder={t('auth.country_search')} aria-label={t('auth.country_search')}
            role="combobox" aria-expanded="true" aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={list[active] ? `${listId}-${list[active].iso}` : undefined}
            className="w-full rounded-full bg-white/[0.04] border border-white/10 ps-9 pe-3 py-2.5 text-base sm:text-sm text-ink placeholder:text-muted/70 focus:outline-none focus:border-lavender/60" />
        </div>
      </div>
      <ul ref={listRef} id={listId} role="listbox" aria-label={t('auth.country_code')} className="max-h-72 overflow-y-auto overscroll-contain py-1.5">
        {list.length === 0 && <li className="px-4 py-6 text-center text-sm text-muted">{t('auth.country_none')}</li>}
        {list.map((c, i) => {
          const selected = c.iso === country.iso;
          return (
            <li key={c.iso} id={`${listId}-${c.iso}`} data-i={i} role="option" aria-selected={selected}
              onMouseEnter={() => setActive(i)} onMouseDown={e => e.preventDefault()} onClick={() => choose(c)}
              className={`mx-1.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm cursor-pointer ${i === active ? 'bg-primary/15 text-ink' : 'text-ink/90'}`}>
              <span className="text-lg leading-none" aria-hidden="true">{c.flag}</span>
              <span className="flex-1 min-w-0 truncate">{name(c)}</span>
              <span dir="ltr" className="tabular-nums text-muted">+{c.dial}</span>
              {selected && <svg className="text-lavender" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg>}
            </li>
          );
        })}
      </ul>
    </div>
  ) : null;

  return { button, panel };
}
