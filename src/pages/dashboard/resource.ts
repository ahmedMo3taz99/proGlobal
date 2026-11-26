// Tiny shared cache for dashboard reads: each endpoint is fetched once and
// shared by every section (overview, bots, orders …), so moving between pages
// shows data instantly. Mutations update the cache in place or invalidate it.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { ApiError, onTokenChange } from '../../lib/api';

export interface Entry<T> {
  data?: T;
  error?: Error;
  loading: boolean;
}

const EMPTY: Entry<never> = { loading: false };
const entries = new Map<string, Entry<unknown>>();
const listeners = new Map<string, Set<() => void>>();
const inflight = new Map<string, Promise<unknown>>();
const fetchers = new Map<string, () => Promise<unknown>>();

function emit(key: string) { listeners.get(key)?.forEach(l => l()); }
function set(key: string, e: Entry<unknown>) { entries.set(key, e); emit(key); }

export function load<T>(key: string, fetcher: () => Promise<T>, force = false): Promise<unknown> {
  fetchers.set(key, fetcher);
  const running = inflight.get(key);
  if (running && !force) return running;
  const prev = entries.get(key) ?? EMPTY;
  set(key, { data: prev.data, loading: true });
  const p = fetcher()
    .then(data => { if (inflight.get(key) === p) set(key, { data, loading: false }); })
    .catch((error: unknown) => {
      if (inflight.get(key) !== p) return;
      set(key, { data: prev.data, loading: false, error: error instanceof Error ? error : new Error(String(error)) });
    })
    .finally(() => { if (inflight.get(key) === p) inflight.delete(key); });
  inflight.set(key, p);
  return p;
}

/** Replace cached data locally (optimistic updates). */
export function mutate<T>(key: string, update: (prev: T | undefined) => T | undefined): void {
  const prev = entries.get(key) as Entry<T> | undefined;
  set(key, { ...(prev ?? EMPTY), data: update(prev?.data) });
}

/** Refetch a key if anything has loaded it before. */
export function invalidate(key: string): void {
  const f = fetchers.get(key);
  if (f) void load(key, f, true);
}

/** Drop everything (sign-out / another account). */
export function clearAll(): void {
  inflight.clear();
  const keys = [...entries.keys()];
  entries.clear();
  keys.forEach(emit);
}

onTokenChange(t => { if (!t) clearAll(); });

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
    if (!e || (e.data === undefined && !e.loading && !e.error)) void load(key, () => ref.current());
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
