// Mock transport for VITE_MOCK_API=1 — lets the whole storefront run without
// the real API (the "proglobal" workspace is not public yet). Responses follow
// the Laravel envelope and field names of routes/api/v1/*. State lives in
// localStorage ("pg_mock_db") so it survives the "gateway" redirect.
//
// Demo data:
//   sign in:   phone +966 500000000  or  demo@proglobal.test  /  demo12345
//   OTP:       123456 (register + forgot password)
//   coupons:   PG10 (10%), LAUNCH50 ($50 off), FREE100 (100% → activated without payment),
//              PG50 (50%, the promotion-popup offer, ends 2026-11-30T19:59:59Z)
//   failures:  a guest name/email containing "fail" makes the card payment fail
// Card orders confirm ~6 s after creation, crypto orders ~20 s.
import type { RawResponse, Transport } from './api';
import { API_BASE } from './api';

interface MUser { id: number; name: string; email: string | null; phone: string; password: string }
interface MOrder {
  id: number; order_number: string; user_id: number; package_id: number; price: number; original_price: number;
  discount_amount: number; payment_method: 'ngenius' | 'arrows'; created: number; settle_after: number;
  outcome: 'completed' | 'failed'; activated: boolean;
}
interface MSub { id: number; user_id: number; package_id: number; start_at: string; expire_at: string }
interface DB {
  seq: number;
  users: MUser[];
  orders: MOrder[];
  subs: MSub[];
  tokens: Record<string, number>;
  pending: Record<string, { name: string; email: string | null; phone: string; password: string }>;
  resets: Record<string, number>;
}

const OTP = '123456';
const DB_KEY = 'pg_mock_db';

const PRODUCTS = [
  { id: 11, name: 'Aura Scalping', packages: [[101, '1month', 300], [102, '6month', 750], [103, '12month', 1200]] },
  { id: 12, name: 'Currency Falcon', packages: [[201, '1month', 199], [202, '6month', 499], [203, '12month', 750]] },
  // Comes back without its packages relation, like a cached API response — exercises the fallback.
  { id: 13, name: 'Royal Golden Hedge', packages: [[301, '1month', 499], [302, '6month', 1200], [303, '12month', 2500]], hidePackages: true },
] as const;

const COUPONS: Record<string, { type: 'percent' | 'fixed'; value: number }> = {
  PG10: { type: 'percent', value: 10 },
  LAUNCH50: { type: 'fixed', value: 50 },
  FREE100: { type: 'percent', value: 100 },
  PG50: { type: 'percent', value: 50 },
};

const MONTHS: Record<string, number> = { '1month': 1, '6month': 6, '12month': 12 };

function allPackages() {
  return PRODUCTS.flatMap(p => p.packages.map(([id, time, price]) => ({
    // Bot plans have name: null (contract §1); the category carries the bot name.
    id, product_id: p.id, name: null, description: `${p.name} — ${MONTHS[time]} months`, price, time, is_featured: time === '6month',
    features: { ar: [], en: [] }, category: { id: p.id + 100, name: p.name },
  })));
}
const pkg = (id: number) => allPackages().find(p => p.id === id);
const toSql = (d: Date) => d.toISOString().slice(0, 19).replace('T', ' ');

function seed(): DB {
  const now = new Date();
  const start = new Date(now.getTime() - 20 * 86_400_000);
  const end = new Date(start.getTime() + 30 * 86_400_000);
  return {
    seq: 1000,
    users: [{ id: 1, name: 'Demo Trader', email: 'demo@proglobal.test', phone: '+966500000000', password: 'demo12345' }],
    orders: [{
      id: 900, order_number: 'PKG-1761000000-1-4821', user_id: 1, package_id: 201, price: 199, original_price: 199,
      discount_amount: 0, payment_method: 'ngenius', created: start.getTime(), settle_after: 0, outcome: 'completed', activated: true,
    }],
    subs: [{ id: 1, user_id: 1, package_id: 201, start_at: iso(start), expire_at: iso(end) }],
    tokens: {}, pending: {}, resets: {},
  };
}

function iso(d: Date) { return d.toISOString(); }

function load(): DB {
  try { const raw = localStorage.getItem(DB_KEY); if (raw) return JSON.parse(raw) as DB; } catch { /* reseed */ }
  const db = seed(); save(db); return db;
}
function save(db: DB) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* ignore */ } }

const ok = (data: unknown, message?: string, status = 200): RawResponse => ({ status, json: { success: true, ...(message ? { message } : {}), data } });
const fail = (status: number, message: string, errors?: Record<string, string[]>, extra?: Record<string, unknown>): RawResponse =>
  ({ status, json: { success: false, message, ...(errors ? { errors } : {}), ...extra } });

const userOut = (u: MUser) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, avatar: null, type: 'user', role: 'user', created_at: '2026-01-01T00:00:00.000Z' });

function issueToken(db: DB, userId: number) {
  const tok = `mock.${userId}.${Math.random().toString(36).slice(2)}`;
  db.tokens[tok] = userId;
  return tok;
}

/** Settle orders whose time has come and activate their subscription once. */
function settle(db: DB, o: MOrder): string {
  if (o.activated) return o.outcome;
  if (Date.now() - o.created < o.settle_after) return 'pending';
  o.activated = true;
  if (o.outcome === 'completed') {
    const p = pkg(o.package_id);
    const start = new Date();
    const end = new Date(start.getTime() + (MONTHS[p?.time ?? '1month'] ?? 1) * 30 * 86_400_000);
    db.subs.push({ id: ++db.seq, user_id: o.user_id, package_id: o.package_id, start_at: iso(start), expire_at: iso(end) });
  }
  save(db);
  return o.outcome;
}

function orderOut(db: DB, o: MOrder) {
  const p = pkg(o.package_id);
  return {
    id: o.id, order_number: o.order_number,
    package: p ?? null,
    price: o.price, original_price: o.original_price, discount_amount: o.discount_amount,
    payment_method: o.payment_method, payment_status: settle(db, o), transaction_id: null,
    date: iso(new Date(o.created)), created_at: iso(new Date(o.created)),
  };
}

function discountFor(code: string | undefined, price: number): { discount: number; error?: string } {
  if (!code) return { discount: 0 };
  const c = COUPONS[code.trim().toUpperCase()];
  if (!c) return { discount: 0, error: 'invalid' };
  return { discount: c.type === 'percent' ? (price * c.value) / 100 : Math.min(c.value, price) };
}

const CRYPTO: Record<string, { scheme: string; address: string; rate: number }> = {
  USDT_TRC20: { scheme: 'tron', address: 'TQ7mock9hS2kq1VXzXx4aYQ3pXwq8rT1ZR', rate: 1 },
  USDT_ERC20: { scheme: 'ethereum', address: '0x8a3F4c1E9b2D7e6A5f0C3b8D1e4F7a2B9c6D0e3F', rate: 1 },
  USDT_SOL: { scheme: 'solana', address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', rate: 1 },
  USDC_ERC20: { scheme: 'ethereum', address: '0x8a3F4c1E9b2D7e6A5f0C3b8D1e4F7a2B9c6D0e3F', rate: 1 },
  USDC_SOL: { scheme: 'solana', address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', rate: 1 },
  BTC: { scheme: 'bitcoin', address: 'bc1qmock0x7l9h3r2v8s4k6y5t0w9q2p8n3j4h5g6f', rate: 1 / 97000 },
  ETH: { scheme: 'ethereum', address: '0x8a3F4c1E9b2D7e6A5f0C3b8D1e4F7a2B9c6D0e3F', rate: 1 / 3400 },
  TRX: { scheme: 'tron', address: 'TQ7mock9hS2kq1VXzXx4aYQ3pXwq8rT1ZR', rate: 1 / 0.24 },
  SOL: { scheme: 'solana', address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', rate: 1 / 190 },
};

async function handle(method: string, path: string, query: URLSearchParams, body: Record<string, unknown>, headers: Record<string, string>): Promise<RawResponse> {
  if (headers['X-Workspace'] !== 'proglobal') return fail(400, 'Unknown workspace');
  const lang = headers['Accept-Language'] === 'en' ? 'en' : 'ar';
  const L = (en: string, ar: string) => (lang === 'en' ? en : ar);
  const db = load();
  const token = headers.Authorization?.replace(/^Bearer\s+/, '');
  const me = token ? db.users.find(u => u.id === db.tokens[token]) : undefined;
  const needAuth = () => fail(401, L('Unauthenticated', 'غير مصرح'));
  const s = (k: string) => (typeof body[k] === 'string' ? (body[k] as string).trim() : '');

  // ---------------------------------------------------------------- auth
  if (method === 'POST' && path === 'auth/login') {
    const id = s('identifier').toLowerCase();
    const u = db.users.find(x => x.email?.toLowerCase() === id || x.phone === id);
    if (!u || u.password !== body.password) return fail(401, L('Invalid phone number or password', 'رقم الهاتف أو كلمة المرور غير صحيحة'));
    const tok = issueToken(db, u.id); save(db);
    return ok({ user: userOut(u), token: tok, token_type: 'Bearer' }, L('Login successful', 'تم تسجيل الدخول بنجاح'));
  }
  if (method === 'POST' && path === 'auth/register') {
    const errors: Record<string, string[]> = {};
    if (!s('name')) errors.name = [L('The name field is required.', 'حقل الاسم مطلوب.')];
    if (!/^\+\d{7,15}$/.test(s('phone'))) errors.phone = [L('The phone format is invalid.', 'صيغة رقم الهاتف غير صحيحة.')];
    else if (db.users.some(u => u.phone === s('phone'))) errors.phone = [L('The phone has already been taken.', 'رقم الهاتف مسجل مسبقاً.')];
    if (s('email') && db.users.some(u => u.email === s('email').toLowerCase())) errors.email = [L('The email has already been taken.', 'البريد الإلكتروني مسجل مسبقاً.')];
    if (String(body.password ?? '').length < 8) errors.password = [L('The password must be at least 8 characters.', 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.')];
    if (Object.keys(errors).length) return fail(422, L('Validation errors', 'أخطاء في البيانات'), errors);
    const vid = Math.random().toString(36).slice(2, 18);
    db.pending[vid] = { name: s('name'), email: s('email').toLowerCase() || null, phone: s('phone'), password: String(body.password) };
    save(db);
    return ok({ requires_verification: true, verification_id: vid, debug_otp: OTP }, L('Verification code sent', 'تم إرسال رمز التحقق'), 201);
  }
  if (method === 'POST' && path === 'auth/register/send-verification-code') {
    const vid = Object.keys(db.pending).find(k => db.pending[k].phone === s('phone'));
    if (!vid) return fail(500, L('No registration found for this phone number', 'لم يتم العثور على طلب تسجيل بهذا الرقم'));
    return ok({ verification_id: vid, debug_otp: OTP }, L('Code sent', 'تم إرسال الكود'));
  }
  if (method === 'POST' && path === 'auth/register/verify-phone') {
    const p = db.pending[s('verification_id')];
    if (!p) return fail(400, L('Registration request expired', 'انتهت صلاحية الطلب'));
    if (s('code') !== OTP) return fail(400, L('Invalid verification code', 'رمز التحقق غير صحيح'));
    const u: MUser = { id: ++db.seq, ...p };
    db.users.push(u);
    delete db.pending[s('verification_id')];
    const tok = issueToken(db, u.id); save(db);
    return ok({ user: userOut(u), token: tok, token_type: 'Bearer' }, L('Registration successful', 'تم التسجيل بنجاح'), 201);
  }
  if (method === 'POST' && path === 'auth/forgot-password/send-code') {
    if (!db.users.some(u => u.phone === s('phone'))) return fail(404, L('No account with this phone number', 'لا يوجد حساب بهذا الرقم'));
    return ok({ verification_id: 'fp', debug_otp: OTP }, L('Code sent', 'تم إرسال الكود'));
  }
  if (method === 'POST' && path === 'auth/forgot-password/verify-code') {
    const u = db.users.find(x => x.phone === s('phone'));
    if (!u) return fail(404, L('User not found', 'المستخدم غير موجود'));
    if (s('code') !== OTP) return fail(400, L('Invalid or expired code', 'الكود غير صحيح أو منتهي'));
    const rt = `rt_${Math.random().toString(36).slice(2)}`;
    db.resets[rt] = u.id; save(db);
    return ok({ reset_token: rt }, L('Code verified', 'تم التحقق من الكود'));
  }
  if (method === 'POST' && path === 'auth/forgot-password/set-password') {
    const uid = db.resets[s('reset_token')];
    const u = db.users.find(x => x.id === uid);
    if (!u) return fail(400, L('Invalid or expired reset token', 'رمز إعادة التعيين غير صالح'));
    if (String(body.password ?? '').length < 8) return fail(422, L('Validation errors', 'أخطاء في البيانات'), { password: [L('The password must be at least 8 characters.', 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.')] });
    u.password = String(body.password);
    delete db.resets[s('reset_token')];
    const tok = issueToken(db, u.id); save(db);
    return ok({ message: 'Password has been reset', token: tok }, L('Password reset successful', 'تم تعيين كلمة المرور بنجاح'));
  }
  if (method === 'POST' && path === 'auth/logout') {
    if (token) { delete db.tokens[token]; save(db); }
    return ok({ message: 'Logged out successfully' });
  }
  if (method === 'POST' && path === 'auth/refresh') return fail(401, L('Token refresh failed', 'فشل تحديث الرمز'));

  // ---------------------------------------------------------------- catalog
  if (method === 'GET' && path === 'frontend/products') {
    const items = PRODUCTS.map(p => ({
      id: p.id, name: p.name, price: p.packages[0][2],
      packages: 'hidePackages' in p ? undefined : allPackages().filter(x => x.product_id === p.id),
    }));
    return ok({ items, pagination: { current_page: 1, last_page: 1, per_page: 50, total: items.length } });
  }
  if (method === 'GET' && path === 'frontend/packages') {
    const pid = Number(query.get('product_id'));
    const items = allPackages().filter(x => !pid || x.product_id === pid);
    return ok({ items, pagination: { current_page: 1, last_page: 1, per_page: 50, total: items.length } });
  }
  let m = /^frontend\/packages\/(\d+)$/.exec(path);
  if (method === 'GET' && m) {
    const p = pkg(Number(m[1]));
    return p ? ok(p) : fail(404, L('Not found', 'غير موجود'));
  }
  if (method === 'POST' && path === 'frontend/coupons/validate') {
    const p = pkg(Number(body.item_id));
    if (!p) return fail(404, L('Not found', 'غير موجود'));
    const d = discountFor(s('coupon_code'), p.price);
    if (d.error) return fail(400, L('Invalid or expired coupon code', 'كود الخصم غير صحيح أو منتهي الصلاحية'));
    return ok({ coupon: { code: s('coupon_code').toUpperCase() }, original_price: p.price, discount_amount: d.discount, final_price: Math.max(0, p.price - d.discount), item: { id: p.id, type: 'package' } });
  }

  if (method === 'GET' && path === 'public/promotion-popup') {
    return ok({ enabled: false, coupon_offer: { code: 'PG50', value: 50, value_type: 'percent', ends_at: '2026-11-30T19:59:59Z', once_per_customer: true, bonus_days: 30 } });
  }

  // ---------------------------------------------------------------- payments
  if (method === 'GET' && path === 'public/payment-methods') {
    return ok([
      { id: 1, code: 'ngenius', name: { en: 'Card', ar: 'بطاقة' }, is_active: true },
      { id: 2, code: 'arrows', name: { en: 'Crypto', ar: 'عملات رقمية' }, is_active: true },
    ]);
  }
  if (method === 'POST' && path === 'user/orders/packages') {
    const p = pkg(Number(body.package_id));
    if (!p) return fail(422, L('Validation errors', 'أخطاء في البيانات'), { package_id: [L('The selected package id is invalid.', 'الباقة المختارة غير صحيحة.')] });
    let user = me;
    let guestReset: string | null = null;
    if (!user) {
      const email = s('customer_email').toLowerCase();
      const cc = s('customer_country_code').replace(/^\+?/, '+');
      const local = s('customer_phone').replace(/\D/g, '');
      const phone = local ? (s('customer_phone').startsWith('+') ? `+${local}` : `${cc === '+' ? '' : cc}${local}`) : '';
      if (!email && !phone.startsWith('+')) {
        return fail(422, L('Validation errors', 'أخطاء في البيانات'), { customer_contact: [L('Either email or phone number with country code is required', 'يجب إدخال البريد الإلكتروني أو رقم الهاتف مع كود الدولة')] });
      }
      user = db.users.find(u => (email && u.email === email) || (phone && u.phone === phone));
      if (!user) {
        user = { id: ++db.seq, name: s('customer_name') || 'Guest', email: email || null, phone, password: Math.random().toString(36) };
        db.users.push(user);
        guestReset = `rt_${Math.random().toString(36).slice(2)}`;
        db.resets[guestReset] = user.id;
      }
    }
    const d = discountFor(s('coupon_code') || undefined, p.price);
    if (d.error) return fail(422, L('Invalid or expired coupon code', 'كود الخصم غير صحيح أو منتهي الصلاحية'), undefined, { error_code: 'coupon_invalid' });
    const total = Math.max(0, p.price - d.discount);
    const methodCode = body.payment_method === 'arrows' ? 'arrows' : 'ngenius';
    const failing = /fail/i.test(`${s('customer_name')} ${s('customer_email')}`);
    const o: MOrder = {
      id: ++db.seq, order_number: `PKG-${Math.floor(Date.now() / 1000)}-${user.id}-${1000 + Math.floor(Math.random() * 9000)}`,
      user_id: user.id, package_id: p.id, price: total, original_price: p.price, discount_amount: d.discount,
      payment_method: methodCode, created: Date.now(), settle_after: total <= 0 ? 0 : methodCode === 'arrows' ? 20_000 : 6_000,
      outcome: failing && methodCode === 'ngenius' ? 'failed' : 'completed', activated: false,
    };
    db.orders.push(o);
    save(db);
    const base = { order_id: o.id, order_number: o.order_number, price: total, original_price: p.price, discount_amount: d.discount, package: { id: p.id, name: p.name, price: p.price } };
    if (total <= 0) { settle(db, o); return ok({ ...base, payment_url: null, activated: true }, L('Package activated successfully', 'تم تفعيل الباقة بنجاح')); }
    if (methodCode === 'arrows') {
      const cur = String(body.currency ?? 'BTC').toUpperCase();
      const c = CRYPTO[cur] ?? CRYPTO.BTC;
      const amount = Number((total * c.rate).toFixed(c.rate === 1 ? 2 : 8));
      return ok({ ...base, payment_url: `${c.scheme}:${c.address}?amount=${amount}`, payment_currency: cur, payment_amount: amount, payment_amount_usd: total }, L('Order created successfully', 'تم إنشاء الطلب بنجاح'));
    }
    // "Hosted card page": in mock mode we go straight back to the callback, as the gateway would.
    const ret = new URLSearchParams({ status: o.outcome === 'failed' ? 'failed' : 'success', order_id: String(o.id) });
    if (guestReset && o.outcome !== 'failed') { ret.set('reset_token', guestReset); ret.set('email', user.email ?? ''); ret.set('guest', 'true'); }
    return ok({ ...base, payment_url: `${window.location.origin}/payment/callback?${ret.toString()}` }, L('Order created successfully', 'تم إنشاء الطلب بنجاح'));
  }
  m = /^public\/orders\/packages\/(\d+)\/status$/.exec(path);
  if (method === 'GET' && m) {
    const o = db.orders.find(x => x.id === Number(m![1]));
    if (!o) return fail(404, 'Order not found');
    const st = settle(db, o);
    const p = pkg(o.package_id);
    return ok({
      id: o.id, order_number: o.order_number, payment_status: st, payment_method: o.payment_method,
      price: o.price, original_price: o.original_price, discount_amount: o.discount_amount,
      package: p ? { id: p.id, name: null, category: { id: p.category.id, name: { en: p.category.name, ar: p.category.name } } } : null,
      required_amount: o.price, paid_amount: st === 'completed' ? o.price : 0,
    });
  }
  m = /^public\/orders\/packages\/(\d+)\/ensure-invoice-email$/.exec(path);
  if (method === 'GET' && m) return { status: 200, json: { success: true, sent: true } };

  // ---------------------------------------------------------------- account
  if (path.startsWith('user/')) {
    if (!me) return needAuth();
    if (method === 'GET' && path === 'user/profile') return ok({ user: userOut(me) });
    if (method === 'GET' && path === 'user/subscriptions') {
      db.orders.filter(o => o.user_id === me.id).forEach(o => settle(db, o));
      const legacy = db.subs.filter(x => x.user_id === me.id).map(x => {
        const p = pkg(x.package_id);
        return {
          // category.name is a JSON *string* here, as in the real API (contract §6).
          id: x.id, package_id: x.package_id, package: { id: x.package_id, price: p?.price ?? 0, category: p ? { id: p.category.id, name: JSON.stringify({ en: p.category.name, ar: p.category.name }) } : null },
          start_at: toSql(new Date(x.start_at)), expire_at: toSql(new Date(x.expire_at)), is_active: new Date(x.expire_at).getTime() > Date.now(),
          package_price: p?.price ?? 0, paid_amount: p?.price ?? 0, original_price: p?.price ?? 0, discount_amount: 0,
        };
      });
      return ok({ subscriptions: [], legacy_subscriptions: legacy, pagination: { current_page: 1, last_page: 1, per_page: 50, total: 0 } });
    }
    if (method === 'GET' && path === 'user/orders') {
      const items = db.orders.filter(o => o.user_id === me.id).sort((a, b) => b.created - a.created).map(o => orderOut(db, o));
      return ok({ package_orders: { items, pagination: { current_page: 1, last_page: 1, per_page: 50, total: items.length } } });
    }
    m = /^user\/orders\/packages\/(\d+)$/.exec(path);
    if (method === 'GET' && m) {
      const o = db.orders.find(x => x.id === Number(m![1]) && x.user_id === me.id);
      return o ? ok(orderOut(db, o)) : fail(404, L('Not found', 'غير موجود'));
    }
  }

  return fail(404, `Mock: no handler for ${method} ${path}`);
}

export const mockTransport: Transport = async (url, init) => {
  await new Promise(r => setTimeout(r, 250 + Math.random() * 350));
  const u = new URL(url);
  const basePath = new URL(API_BASE).pathname.replace(/\/+$/, '');
  const path = u.pathname.slice(basePath.length).replace(/^\/+/, '');
  let body: Record<string, unknown> = {};
  if (init.body) { try { body = JSON.parse(init.body) as Record<string, unknown>; } catch { body = {}; } }
  // eslint-disable-next-line no-console
  console.info('[mock api]', init.method, path, init.headers['X-Workspace']);
  return handle(init.method, path, u.searchParams, body, init.headers);
};
