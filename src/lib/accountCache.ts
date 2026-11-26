// Shared cache for the signed-in account reads (dashboard): each endpoint is
// fetched once and shared by every section, so moving between pages shows data
// instantly. Stale-while-revalidate: cached data renders at once and is
// refetched on mount when older than STALE_MS or explicitly invalidated
// (checkout / payment pages call invalidate() so a new order shows up).
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { ApiError, onTokenChange } from './api';

export interface Entry<T> {
  data?: T;
  error?: Error;
  loading: boolean;
  /** When `data` was fetched (0 = invalidated). */
  at: number;
}

const STALE_MS = 30_000;
const EMPTY: Entry<never> = { loading: false, at: 0 };
const entries = new Map<string, Entry<unknown>>();
const listeners = new Map<string, Set<() => void>>();
const inflight = new Map<string, Promise<unknown>>();
const fetchers = new Map<string, () => Promise<unknown>>();

function emit(key: string) { listeners.get(key)?.forEach(l => l()); }
function set(key: string, e: Entry<unknown>) { entries.set(key, e); emit(key); }
const watched = (key: string) => (listeners.get(key)?.size ?? 0) > 0;

export function load<T>(key: string, fetcher: () => Promise<T>, force = false): Promise<unknown> {
  fetchers.set(key, fetcher);
  const running = inflight.get(key);
  if (running && !force) return running;
  const prev = entries.get(key) ?? EMPTY;
  set(key, { ...prev, loading: true });
  const p = fetcher()
    .then(data => { if (inflight.get(key) === p) set(key, { data, loading: false, at: Date.now() }); })
    .catch((error: unknown) => {
      if (inflight.get(key) !== p) return;
      set(key, { data: prev.data, at: prev.at, loading: false, error: error instanceof Error ? error : new Error(String(error)) });
    })
    .finally(() => { if (inflight.get(key) === p) inflight.delete(key); });
  inflight.set(key, p);
  return p;
}

/** Replace cached data locally (optimistic updates). */
export function mutate<T>(key: string, update: (prev: T | undefined) => T | undefined): void {
  const prev = (entries.get(key) ?? EMPTY) as Entry<T>;
  set(key, { ...prev, data: update(prev.data) });
}

/**
 * Mark keys stale: refetched now if a mounted view shows them, otherwise on the
 * next mount (the old data still renders meanwhile).
 */
export function invalidate(...keys: string[]): void {
  keys.forEach(key => {
    const e = entries.get(key);
    if (e) entries.set(key, { ...e, at: 0 });
    const f = fetchers.get(key);
    if (f && watched(key)) void load(key, f, true);
  });
}

/** Drop everything (sign-out / another account). */
export function clearAll(): void {
  inflight.clear();
  const keys = [...entries.keys()];
  entries.clear();
  keys.forEach(emit);
}

// Signed out, or a different session arrived from another tab: forget everything.
onTokenChange((t, source) => { if (!t || source === 'storage') clearAll(); });

export function useResource<T>(key: string, fetcher: () => Promise<T>) {
  const ref = useRef(fetcher);
  ref.current = fetcher;
  const subscribe = useCallback((cb: () => void) => {
    let s = listeners.get(key);
    if (!s) { s = new Set(); listeners.set(key, s); }
    s.add(cb);
    return () => { s!.delete(cb); };
  }, [key]);
  const entry = useSyncExternalStore(subscribe, () => (entries.get(key) ?? EMPTY) as Entry<T>);

  useEffect(() => {
    const e = entries.get(key);
    if (e?.loading) return;
    const fresh = e && e.data !== undefined && Date.now() - e.at < STALE_MS;
    if (!fresh) void load(key, () => ref.current());
  }, [key]);

  const reload = useCallback(() => load(key, () => ref.current(), true), [key]);
  return {
    data: entry.data,
    error: entry.error,
    /** True only while nothing is cached yet (first load): show skeletons. */
    loading: entry.data === undefined && !entry.error,
    refreshing: entry.loading,
    reload,
  };
}

export function errorMessage(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback;
}

/** Keys the dashboard uses; shared with checkout/payment pages for invalidation. */
export const ACCOUNT_KEYS = { profile: 'profile', subs: 'subs', orders: 'orders', unread: 'unread', notifications: 'notifications', files: 'files' } as const;
export const orderKey = (id: string | number) => `order:${id}`;
