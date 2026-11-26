// Small typed client for the shared Laravel API.
//
// Every request carries `X-Workspace: proglobal` (the API serves several
// companies and would otherwise answer with another company's data) and
// `Accept-Language`. The JWT lives in localStorage under `pg_token`.
import i18n from '../i18n';
import type {
  ApiPackage, ApiProduct, AuthResult, CouponCheck, CouponOffer, CreateOrderBody, CreatedOrder, Envelope,
  ForgotSendResult, ForgotVerifyResult, Lang, OrderStatus, OrdersResponse, PackageOrder, Paginated,
  PasswordSetResult, PaymentMethod, RegisterStart, SubscriptionsResponse,
  PaginationMeta, ProfileResponse,
} from './types';

const DEFAULT_BASE = 'https://v2.api.pro-traders-group.com/api/v1';
export const API_BASE = (import.meta.env.VITE_API_URL || DEFAULT_BASE).replace(/\/+$/, '');
export const WORKSPACE = 'proglobal';
export const MOCK_API = import.meta.env.VITE_MOCK_API === '1';

const TOKEN_KEY = 'pg_token';

// ---------------------------------------------------------------- token store

/** source 'storage' = the token was changed by another tab. */
type Listener = (token: string | null, source?: 'storage') => void;
const listeners = new Set<Listener>();

export function getToken(): string | null {
  try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* storage blocked: session-only sign-in */ }
  listeners.forEach(l => l(token));
}

/** Another tab signed in, out or as someone else (storage event): tell listeners. */
export function tokenChangedElsewhere(token: string | null): void {
  listeners.forEach(l => l(token, 'storage'));
}

export function onTokenChange(l: Listener): () => void {
  listeners.add(l);
  return () => { listeners.delete(l); };
}

// ---------------------------------------------------------------- errors

export type ApiErrorKind = 'network' | 'validation' | 'unauthorized' | 'not_found' | 'not_open' | 'rate_limited' | 'server' | 'other';

export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  /** First message per field for 422 responses. */
  readonly fieldErrors: Record<string, string>;
  readonly code?: string;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}, code?: string, kind?: ApiErrorKind) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.code = code;
    this.kind = kind ??
      (status === 0 ? 'network'
      : status === 422 ? 'validation'
      : status === 401 ? 'unauthorized'
      : status === 404 ? 'not_found'
      : status === 429 ? 'rate_limited'
      : status >= 500 ? 'server'
      : 'other');
  }
}

function flattenErrors(errors: Envelope<unknown>['errors']): Record<string, string> {
  const out: Record<string, string> = {};
  if (!errors || typeof errors !== 'object') return out;
  for (const [field, val] of Object.entries(errors)) {
    const msg = Array.isArray(val) ? val[0] : val;
    if (typeof msg === 'string' && msg) out[field] = msg;
  }
  return out;
}

function fallbackMessage(status: number): string {
  const t = i18n.t.bind(i18n);
  if (status === 0) return t('common.err_network');
  if (status === 429) return t('common.err_rate');
  if (status === 401) return t('common.err_session');
  if (status >= 500) return t('common.err_server');
  return t('common.err_generic');
}

// ---------------------------------------------------------------- transport

export interface RawResponse { status: number; json: unknown }
/** body is a JSON string, or FormData for multipart uploads (the browser sets the boundary). */
export type Transport = (url: string, init: { method: string; headers: Record<string, string>; body?: string | FormData; signal?: AbortSignal }) => Promise<RawResponse>;

const fetchTransport: Transport = async (url, init) => {
  const res = await fetch(url, init);
  let json: unknown = null;
  const text = await res.text();
  if (text) { try { json = JSON.parse(text); } catch { json = null; } }
  return { status: res.status, json };
};

let transportPromise: Promise<Transport> | null = null;
function getTransport(): Promise<Transport> {
  if (!transportPromise) {
    transportPromise = MOCK_API
      ? import('./mockApi').then(m => m.mockTransport)
      : Promise.resolve(fetchTransport);
  }
  return transportPromise;
}

export function currentLang(): Lang {
  return i18n.language === 'en' ? 'en' : 'ar';
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Multipart body (file uploads). Takes precedence over `body`. */
  form?: FormData;
  query?: Record<string, string | number | undefined>;
  /** Override Accept-Language (the catalog is always read in English to match names). */
  lang?: Lang;
  /** Send the bearer token when one is stored (default true). */
  auth?: boolean;
  signal?: AbortSignal;
}

let refreshing: Promise<string | null> | null = null;

async function refreshToken(transport: Transport): Promise<string | null> {
  const token = getToken();
  if (!token) return null;
  if (!refreshing) {
    refreshing = transport(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: baseHeaders(currentLang(), token),
    })
      .then(r => {
        const env = r.json as Envelope<{ token?: string }> | null;
        return r.status < 300 && env?.data?.token ? env.data.token : null;
      })
      .catch(() => null)
      .finally(() => { setTimeout(() => { refreshing = null; }, 0); });
  }
  return refreshing;
}

function baseHeaders(lang: Lang, token: string | null): Record<string, string> {
  const h: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': lang,
    'X-Workspace': WORKSPACE,
  };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

/** Full Laravel envelope (some endpoints put pagination in a sibling `meta`). */
export type FullEnvelope<T> = Envelope<T> & { meta?: PaginationMeta };

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  return (await requestEnvelope<T>(path, opts)).data as T;
}

export async function requestEnvelope<T>(path: string, opts: RequestOptions = {}): Promise<FullEnvelope<T>> {
  const transport = await getTransport();
  const method = opts.method ?? 'GET';
  const qs = opts.query
    ? '?' + Object.entries(opts.query)
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  const url = `${API_BASE}/${path.replace(/^\/+/, '')}${qs === '?' ? '' : qs}`;

  const send = (token: string | null) => {
    const headers = baseHeaders(opts.lang ?? currentLang(), token);
    let body: string | FormData | undefined;
    if (opts.form) {
      body = opts.form;
    } else if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    return transport(url, { method, headers, body, signal: opts.signal });
  };

  const token = opts.auth === false ? null : getToken();
  let res: RawResponse;
  try {
    res = await send(token);
    // Expired JWT: try one refresh, then sign out.
    if (res.status === 401 && token && !path.startsWith('auth/')) {
      const fresh = await refreshToken(transport);
      if (fresh) {
        setToken(fresh);
        res = await send(fresh);
      }
      if (res.status === 401) setToken(null);
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError(0, fallbackMessage(0));
  }

  const env = (res.json && typeof res.json === 'object' ? res.json : {}) as FullEnvelope<T> & { error_code?: string };
  if (res.status >= 200 && res.status < 300 && env.success !== false) {
    return env;
  }
  // The ProGlobal workspace is not live yet: the API answers 404 "Unknown workspace.".
  if (env.message === 'Unknown workspace.') {
    throw new ApiError(res.status, i18n.t('common.err_not_open'), {}, undefined, 'not_open');
  }
  const fieldErrors = flattenErrors(env.errors);
  const firstField = Object.values(fieldErrors)[0];
  const message = (res.status === 422 && firstField) || env.message || fallbackMessage(res.status);
  throw new ApiError(res.status, message, fieldErrors, env.error_code);
}

// ---------------------------------------------------------------- endpoints

export const api = {
  // Auth (routes/api/v1/auth.php)
  login: (identifier: string, password: string) =>
    request<AuthResult>('auth/login', { method: 'POST', body: { identifier, password }, auth: false }),
  register: (body: { name: string; email: string; phone: string; password: string; password_confirmation: string }) =>
    request<RegisterStart>('auth/register', { method: 'POST', body, auth: false }),
  registerResend: (phone: string) =>
    request<{ verification_id: string; debug_otp?: string }>('auth/register/send-verification-code', { method: 'POST', body: { phone }, auth: false }),
  registerVerify: (verification_id: string, code: string) =>
    request<AuthResult>('auth/register/verify-phone', { method: 'POST', body: { verification_id, code }, auth: false }),
  forgotSend: (phone: string) =>
    request<ForgotSendResult>('auth/forgot-password/send-code', { method: 'POST', body: { phone }, auth: false }),
  forgotVerify: (phone: string, code: string) =>
    request<ForgotVerifyResult>('auth/forgot-password/verify-code', { method: 'POST', body: { phone, code }, auth: false }),
  setPassword: (reset_token: string, password: string) =>
    request<PasswordSetResult>('auth/forgot-password/set-password', {
      method: 'POST', body: { reset_token, password, password_confirmation: password }, auth: false,
    }),
  logout: () => request<unknown>('auth/logout', { method: 'POST' }),

  // Catalog (routes/api/v1/frontend.php)
  products: () =>
    request<Paginated<ApiProduct>>('frontend/products', { query: { per_page: 50 }, lang: 'en', auth: false }),
  packagesForProduct: (productId: number) =>
    request<Paginated<ApiPackage>>('frontend/packages', { query: { product_id: productId, per_page: 50 }, lang: 'en', auth: false }),
  package: (id: number) => request<ApiPackage>(`frontend/packages/${id}`, { auth: false }),
  validateCoupon: (coupon_code: string, packageId: number) =>
    request<CouponCheck>('frontend/coupons/validate', {
      method: 'POST', body: { coupon_code, item_id: packageId, item_type: 'package' },
    }),

  promotionPopup: () => request<{ coupon_offer?: CouponOffer | null }>('public/promotion-popup', { auth: false }),

  // Payments (routes/api/v1/public.php, user.php)
  paymentMethods: () => request<PaymentMethod[]>('public/payment-methods', { auth: false }),
  createOrder: (body: CreateOrderBody) => request<CreatedOrder>('user/orders/packages', { method: 'POST', body }),
  orderStatus: (id: string | number) => request<OrderStatus>(`public/orders/packages/${id}/status`, { auth: false }),
  ensureInvoiceEmail: (id: string | number) =>
    request<unknown>(`public/orders/packages/${id}/ensure-invoice-email`, { auth: false }),

  // Account (routes/api/v1/user.php)
  profile: () => request<ProfileResponse>('user/profile'),
  subscriptions: () => request<SubscriptionsResponse>('user/subscriptions', { query: { per_page: 50 } }),
  orders: () => request<OrdersResponse>('user/orders', { query: { type: 'packages', per_page: 50 } }),
  order: (id: string | number) => request<PackageOrder>(`user/orders/packages/${encodeURIComponent(String(id))}`),
};
