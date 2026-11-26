// Joins the static marketing content (src/data/products.ts) with live plan
// prices and package ids from the API. API products are matched to the static
// bots by English name; their packages become the purchasable plans.
import { useEffect, useState } from 'react';
import { PRODUCTS, type Product } from '../data/products';
import { api } from './api';
import { monthsOf, planKeyOf } from './format';
import type { ApiPackage } from './types';
import { STORE_ENABLED } from './store';

export interface CatalogPlan {
  packageId: number;
  price: number;
  time: string;
  months: number | null;
  key: 'monthly' | 'semi' | 'annual' | null;
  badge?: 'popular' | 'best';
}

export interface CatalogBot {
  product: Product;
  apiProductId: number;
  plans: CatalogPlan[];
}

export type Catalog = Map<string, CatalogBot>;

export type CatalogState =
  | { status: 'loading' }
  | { status: 'ready'; bots: Catalog }
  | { status: 'error' };

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

function toPlans(product: Product, pkgs: ApiPackage[]): CatalogPlan[] {
  return pkgs
    .filter(p => p.time !== 'customize' && Number.isFinite(Number(p.price)))
    .map(p => {
      const key = planKeyOf(p.time);
      const badge = key ? product.plans.find(sp => sp.labelKey === key)?.badge : undefined;
      return { packageId: p.id, price: Number(p.price), time: p.time, months: monthsOf(p.time), key, badge };
    })
    .sort((a, b) => (a.months ?? 999) - (b.months ?? 999) || a.price - b.price);
}

async function fetchCatalog(): Promise<Catalog> {
  const res = await api.products();
  const items = res?.items ?? [];
  const bots: Catalog = new Map();
  await Promise.all(PRODUCTS.map(async product => {
    const match = items.find(p => norm(p.name) === norm(product.nameEn));
    if (!match) return;
    let pkgs = match.packages ?? [];
    // The products list is cached server-side and may come back without its
    // packages relation; fall back to the packages endpoint filtered by product.
    if (!pkgs.length) {
      try { pkgs = (await api.packagesForProduct(match.id))?.items ?? []; } catch { pkgs = []; }
    }
    const plans = toPlans(product, pkgs);
    if (plans.length) bots.set(product.slug, { product, apiProductId: match.id, plans });
  }));
  return bots;
}

let cached: Promise<Catalog> | null = null;

export function loadCatalog(): Promise<Catalog> {
  // Store switched off at build time: behave exactly like an unreachable API.
  if (!STORE_ENABLED) return Promise.reject(new Error('store disabled'));
  if (!cached) {
    cached = fetchCatalog().catch(err => { cached = null; throw err; });
  }
  return cached;
}

export function useCatalog(): CatalogState {
  const [state, setState] = useState<CatalogState>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    loadCatalog()
      .then(bots => { if (alive) setState({ status: 'ready', bots }); })
      .catch(() => { if (alive) setState({ status: 'error' }); });
    return () => { alive = false; };
  }, []);
  return state;
}

export function findPackage(bots: Catalog, packageId: number): { bot: CatalogBot; plan: CatalogPlan } | null {
  for (const bot of bots.values()) {
    const plan = bot.plans.find(p => p.packageId === packageId);
    if (plan) return { bot, plan };
  }
  return null;
}
