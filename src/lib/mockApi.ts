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

interface MUser {
  id: number; name: string; email: string | null; phone: string; password: string;
  username?: string | null; avatar?: string | null; created_at?: string;
}
interface MNotification {
  id: string; user_id: number; title: { en: string; ar: string } | string; message: { en: string; ar: string } | string;
  kind: 'info' | 'success' | 'warning' | 'error'; read_at: string | null; created_at: string;
}
/** package_subscriptions row (admin-granted); purchases write user_packages (MSub). */
interface MModernSub { id: number; user_id: number; package_id: number; start_date: string; end_date: string; status: 'active' | 'expired' }
interface MOrder {
  id: number; order_number: string; user_id: number; package_id: number; price: number; original_price: number;
  discount_amount: number; payment_method: 'ngenius' | 'tap' | 'arrows'; created: number; settle_after: number;
  outcome: 'completed' | 'failed'; activated: boolean;
  /** Crypto only: simulate a short transfer (insufficient_amount, never settles). */
  underpay?: boolean;
}
interface MSub { id: number; user_id: number; package_id: number; start_at: string; expire_at: string }
interface DB {
  v?: number;
  seq: number;
  users: MUser[];
  orders: MOrder[];
  subs: MSub[];
  modern?: MModernSub[];
  notifications?: MNotification[];
  tokens: Record<string, number>;
  pending: Record<string, { name: string; email: string | null; phone: string; password: string }>;
  resets: Record<string, number>;
}

const OTP = '123456';
const DB_KEY = 'pg_mock_db';
/** Bump when the seed changes: older saved databases are replaced. */
const DB_VERSION = 2;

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
  const now = Date.now();
  const DAY = 86_400_000;
  const at = (daysAgo: number) => new Date(now - daysAgo * DAY);
  const order = (id: number, pkgId: number, daysAgo: number, method: 'ngenius' | 'tap' | 'arrows', outcome: 'completed' | 'failed', discount = 0, pending = false): MOrder => {
    const p = pkg(pkgId)!;
    return {
      id, order_number: `PKG-${Math.floor(at(daysAgo).getTime() / 1000)}-1-${4000 + id}`, user_id: 1, package_id: pkgId,
      price: p.price - discount, original_price: p.price, discount_amount: discount, payment_method: method,
      created: at(daysAgo).getTime(), settle_after: pending ? 365 * DAY : 0, outcome, activated: !pending,
    };
  };
  return {
    v: DB_VERSION,
    seq: 1000,
    users: [{
      id: 1, name: 'Demo Trader', email: 'demo@proglobal.test', phone: '+966500000000', password: 'demo12345',
      username: 'demo_trader', avatar: null, created_at: at(240).toISOString(),
    }],
    orders: [
      // Currency Falcon 6 months, with the PG10 coupon — active, 152 days in.
      order(901, 202, 28, 'ngenius', 'completed', 49.9),
      // Aura Scalping monthly by crypto — active, ends in 9 days.
      order(902, 101, 21, 'arrows', 'completed'),
      // Royal Golden Hedge monthly — expired.
      order(903, 301, 95, 'ngenius', 'completed'),
      order(904, 303, 3, 'ngenius', 'failed'),
      order(905, 103, 1, 'arrows', 'completed', 0, true),
    ],
    subs: [
      { id: 1, user_id: 1, package_id: 202, start_at: iso(at(28)), expire_at: iso(new Date(at(28).getTime() + 180 * DAY)) },
      { id: 2, user_id: 1, package_id: 101, start_at: iso(at(21)), expire_at: iso(new Date(at(21).getTime() + 30 * DAY)) },
    ],
    modern: [
      { id: 31, user_id: 1, package_id: 301, start_date: iso(at(95)), end_date: iso(at(65)), status: 'expired' },
    ],
    notifications: [
      { id: 'n-6', user_id: 1, kind: 'warning', read_at: null, created_at: iso(new Date(now - 2 * 3_600_000)),
        title: { en: 'Aura Scalping renews soon', ar: 'اشتراك Aura Scalping يقترب من الانتهاء' },
        message: { en: 'Your monthly plan ends in 9 days. Renew to keep the bot running without a gap.', ar: 'تنتهي باقتك الشهرية خلال 9 أيام. جدّد الآن ليستمر الروبوت في العمل دون انقطاع.' } },
      { id: 'n-5', user_id: 1, kind: 'info', read_at: null, created_at: iso(at(1)),
        title: { en: 'Crypto payment awaiting confirmation', ar: 'دفعة العملات الرقمية بانتظار التأكيد' },
        message: { en: 'We are waiting for network confirmations on your Aura Scalping 12-month order.', ar: 'ننتظر تأكيدات الشبكة لطلب Aura Scalping لمدة 12 شهراً.' } },
      { id: 'n-4', user_id: 1, kind: 'error', read_at: null, created_at: iso(at(3)),
        title: { en: 'Payment failed', ar: 'فشلت عملية الدفع' },
        message: { en: 'Your card payment for Royal Golden Hedge was declined. No amount was charged.', ar: 'تم رفض الدفع بالبطاقة لباقة Royal Golden Hedge، ولم يتم خصم أي مبلغ.' } },
      { id: 'n-3', user_id: 1, kind: 'success', read_at: iso(at(20)), created_at: iso(at(21)),
        title: { en: 'Aura Scalping is active', ar: 'تم تفعيل Aura Scalping' },
        message: { en: 'Your subscription is live. Our team will contact you to connect the bot to your account.', ar: 'اشتراكك فعّال الآن، وسيتواصل معك فريقنا لربط الروبوت بحسابك.' } },
      { id: 'n-2', user_id: 1, kind: 'success', read_at: iso(at(27)), created_at: iso(at(28)),
        title: { en: 'Payment received', ar: 'تم استلام الدفعة' },
        message: { en: 'Thank you! Your Currency Falcon 6-month plan is now active.', ar: 'شكراً لك! باقة Currency Falcon لمدة 6 أشهر أصبحت فعّالة.' } },
      { id: 'n-1', user_id: 1, kind: 'info', read_at: iso(at(200)), created_at: iso(at(240)),
        title: { en: 'Welcome to Pro Global Solutions', ar: 'مرحباً بك في Pro Global Solutions' },
        message: { en: 'Your account is ready. Browse the bots to get started.', ar: 'حسابك جاهز. تصفّح الروبوتات للبدء.' } },
    ],
    tokens: {}, pending: {}, resets: {},
  };
}

function iso(d: Date) { return d.toISOString(); }

function load(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) {
      const db = JSON.parse(raw) as DB;
      if (db.v === DB_VERSION) return db;
      // Older seed: keep signed-in sessions, refresh the data.
      const fresh = seed(); fresh.tokens = db.tokens ?? {}; save(fresh); return fresh;
    }
  } catch { /* reseed */ }
  const db = seed(); save(db); return db;
}
function save(db: DB) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* ignore */ } }

const ok = (data: unknown, message?: string, status = 200): RawResponse => ({ status, json: { success: true, ...(message ? { message } : {}), data } });
const fail = (status: number, message: string, errors?: Record<string, string[]>, extra?: Record<string, unknown>): RawResponse =>
  ({ status, json: { success: false, message, ...(errors ? { errors } : {}), ...extra } });

const userOut = (u: MUser) => ({
  id: u.id, name: u.name, email: u.email, username: u.username ?? null, phone: u.phone, bio: null, avatar: u.avatar ?? null,
  type: 'user', role: 'user', email_verified_at: null, created_at: u.created_at ?? '2026-01-01T00:00:00.000Z', updated_at: new Date().toISOString(),
});

function notificationOut(n: MNotification) {
  return {
    id: n.id, type: 'App\\Notifications\\GeneralNotification', title: n.title, message: n.message, image_url: null,
    notification_type: n.kind, read: n.read_at !== null, read_at: n.read_at, created_at: n.created_at,
  };
}

function modernOut(x: MModernSub) {
  const p = pkg(x.package_id);
  const end = new Date(x.end_date).getTime();
  const future = end > Date.now();
  return {
    id: x.id, package: p ?? null, start_date: x.start_date, end_date: x.end_date, status: x.status,
    is_active: x.status === 'active' && future, is_expired: x.status === 'expired' || !future,
    days_remaining: future ? Math.floor((end - Date.now()) / 86_400_000) : 0,
    package_price: p?.price ?? 0, paid_amount: p?.price ?? 0, original_price: p?.price ?? 0, discount_amount: 0,
    created_at: x.start_date, updated_at: x.start_date,
  };
}

/** Reads a File into a data: URL so the mock avatar survives a reload (small files only). */
function fileToDataUrl(f: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(f);
  });
}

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

async function handle(method: string, path: string, query: URLSearchParams, body: Record<string, unknown>, headers: Record<string, string>, form?: FormData): Promise<RawResponse> {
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
      { id: 1, code: 'ngenius', name: { en: 'N-Genius', ar: 'إن-جينيوس' }, is_active: true, brands: ['visa', 'mastercard', 'applepay'] },
      { id: 3, code: 'tap', name: { en: 'Tap', ar: 'تاب' }, is_active: true, brands: ['visa', 'mastercard', 'applepay', 'samsungpay', 'tabby', 'paypal'] },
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
    const methodCode = body.payment_method === 'arrows' ? 'arrows' : body.payment_method === 'tap' ? 'tap' : 'ngenius';
    const failing = /fail/i.test(`${s('customer_name')} ${s('customer_email')}`);
    const o: MOrder = {
      id: ++db.seq, order_number: `PKG-${Math.floor(Date.now() / 1000)}-${user.id}-${1000 + Math.floor(Math.random() * 9000)}`,
      user_id: user.id, package_id: p.id, price: total, original_price: p.price, discount_amount: d.discount,
      payment_method: methodCode, created: Date.now(), settle_after: total <= 0 ? 0 : methodCode === 'arrows' ? 20_000 : 6_000,
      outcome: failing && methodCode !== 'arrows' ? 'failed' : 'completed', activated: false,
      underpay: methodCode === 'arrows' && /underpay/i.test(s('customer_name')),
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
    const settled = settle(db, o);
    // Crypto: report the transfer as seen on-chain for the second half of the wait, like a real gateway.
    const half = o.payment_method === 'arrows' && Date.now() - o.created > o.settle_after / 2;
    // Guest names containing "underpay" simulate a short crypto transfer (half the total, never settles).
    const underpay = !!o.underpay;
    const st = underpay && half ? 'insufficient_amount' : underpay ? 'pending' : settled === 'pending' && half ? 'processing' : settled;
    const p = pkg(o.package_id);
    return ok({
      id: o.id, order_number: o.order_number, payment_status: st, payment_method: o.payment_method,
      price: o.price, original_price: o.original_price, discount_amount: o.discount_amount,
      package: p ? { id: p.id, name: null, category: { id: p.category.id, name: { en: p.category.name, ar: p.category.name } } } : null,
      required_amount: o.price, paid_amount: st === 'completed' ? o.price : st === 'insufficient_amount' ? Math.round(o.price / 2) : 0,
    });
  }
  m = /^public\/orders\/packages\/(\d+)\/ensure-invoice-email$/.exec(path);
  if (method === 'GET' && m) return { status: 200, json: { success: true, sent: true } };

  // ---------------------------------------------------------------- account
  if (path.startsWith('user/')) {
    if (!me) return needAuth();
    const validation = (errors: Record<string, string[]>) => fail(422, 'Validation errors', errors);
    if (method === 'GET' && path === 'user/profile') return ok({ user: userOut(me), chatbot_package: null, chatbot_status: { has_active_package: false, remaining_conversations: 0, is_admin: false } });
    if (method === 'PUT' && path === 'user/profile') {
      const errors: Record<string, string[]> = {};
      if ('name' in body && !s('name')) errors.name = [L('The name field is required.', 'حقل الاسم مطلوب.')];
      if ('name' in body && s('name').length > 255) errors.name = [L('The name may not be greater than 255 characters.', 'يجب ألا يزيد الاسم عن 255 حرفاً.')];
      if ('email' in body) {
        const em = s('email').toLowerCase();
        if (!em) errors.email = [L('The email field is required.', 'حقل البريد الإلكتروني مطلوب.')];
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) errors.email = [L('The email must be a valid email address.', 'يجب أن يكون البريد الإلكتروني صالحاً.')];
        else if (db.users.some(u => u.id !== me.id && u.email === em)) errors.email = [L('The email has already been taken.', 'البريد الإلكتروني مسجل مسبقاً.')];
      }
      if ('phone' in body && s('phone')) {
        if (s('phone').length > 20) errors.phone = [L('The phone may not be greater than 20 characters.', 'يجب ألا يزيد رقم الهاتف عن 20 حرفاً.')];
        else if (db.users.some(u => u.id !== me.id && u.phone === s('phone'))) errors.phone = [L('The phone has already been taken.', 'رقم الهاتف مسجل مسبقاً.')];
      }
      if (Object.keys(errors).length) return validation(errors);
      if ('name' in body) me.name = s('name');
      if ('email' in body) me.email = s('email').toLowerCase();
      if ('phone' in body) me.phone = s('phone');
      save(db);
      return ok({ user: userOut(me) }, 'تم تحديث الملف الشخصي بنجاح');
    }
    if (method === 'PUT' && (path === 'user/username' || path === 'user/profile/username')) {
      const un = s('username');
      if (!/^[a-zA-Z0-9_]{3,30}$/.test(un)) return validation({ username: [L('The username format is invalid.', 'صيغة اسم المستخدم غير صحيحة.')] });
      if (db.users.some(u => u.id !== me.id && u.username?.toLowerCase() === un.toLowerCase())) return validation({ username: [L('The username has already been taken.', 'اسم المستخدم مستخدم مسبقاً.')] });
      me.username = un; save(db);
      return ok({ user: userOut(me) }, 'تم تحديث اسم المستخدم بنجاح');
    }
    if (method === 'POST' && path === 'user/profile/password') {
      const errors: Record<string, string[]> = {};
      const oldP = String(body.old_password ?? ''); const newP = String(body.new_password ?? '');
      if (oldP.length < 8) errors.old_password = [L('The old password must be at least 8 characters.', 'كلمة المرور القديمة يجب أن تكون 8 أحرف على الأقل.')];
      if (newP.length < 8) errors.new_password = [L('The new password must be at least 8 characters.', 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.')];
      if (body.new_password_confirmation !== newP) errors.new_password_confirmation = [L('The new password confirmation and new password must match.', 'تأكيد كلمة المرور غير مطابق.')];
      if (Object.keys(errors).length) return validation(errors);
      // The real API answers these two in Arabic only, with HTTP 400.
      if (oldP !== me.password) return fail(400, 'كلمة المرور القديمة غير صحيحة');
      if (newP === me.password) return fail(400, 'كلمة المرور الجديدة لا يمكن أن تكون نفس كلمة المرور القديمة');
      me.password = newP; save(db);
      return ok(undefined, 'تم تحديث كلمة المرور بنجاح');
    }
    if (method === 'POST' && path === 'user/profile/avatar') {
      const f = form?.get('avatar');
      if (!(f instanceof File)) return validation({ avatar: [L('The avatar field is required.', 'حقل الصورة مطلوب.')] });
      if (!/^image\/(jpeg|png|jpg|gif|webp)$/.test(f.type)) return validation({ avatar: [L('The avatar must be a file of type: jpeg, png, jpg, gif, webp.', 'يجب أن تكون الصورة من نوع: jpeg, png, jpg, gif, webp.')] });
      if (f.size > 5120 * 1024) return validation({ avatar: [L('The avatar may not be greater than 5120 kilobytes.', 'يجب ألا يزيد حجم الصورة عن 5 ميجابايت.')] });
      // Data URL when small enough for localStorage, otherwise an object URL for this session.
      me.avatar = f.size < 900 * 1024 ? await fileToDataUrl(f) : URL.createObjectURL(f);
      save(db);
      return ok({ avatar: me.avatar, user: userOut(me) }, 'تم تحديث الصورة الشخصية بنجاح');
    }
    if (method === 'GET' && path === 'user/files') {
      return ok({
        files: [], pagination: { current_page: 1, per_page: 50, total: 0, total_pages: 0, has_next_page: false, has_prev_page: false },
        stats: { total_files: 0, total_size: 0, total_size_formatted: '0 bytes', images_count: 0, documents_count: 0, videos_count: 0, audio_count: 0, other_count: 0 },
      }, L('Files retrieved successfully', 'تم جلب الملفات بنجاح'));
    }
    const mine = (db.notifications ?? []).filter(n => n.user_id === me.id);
    if (method === 'GET' && path === 'user/notifications') {
      const perPage = Math.min(Number(query.get('per_page') ?? 20) || 20, 100);
      const page = Math.max(1, Number(query.get('page') ?? 1) || 1);
      const list = mine.filter(n => query.get('unread_only') !== 'true' || !n.read_at).sort((a, b) => b.created_at.localeCompare(a.created_at));
      return { status: 200, json: {
        success: true, data: list.slice((page - 1) * perPage, page * perPage).map(notificationOut),
        meta: { current_page: page, last_page: Math.max(1, Math.ceil(list.length / perPage)), per_page: perPage, total: list.length },
      } };
    }
    if (method === 'GET' && path === 'user/notifications/unread-count') return ok({ unread_count: mine.filter(n => !n.read_at).length });
    if (method === 'PUT' && path === 'user/notifications/mark-all-read') {
      let updated = 0;
      mine.forEach(n => { if (!n.read_at) { n.read_at = new Date().toISOString(); updated++; } });
      save(db);
      return ok({ updated_count: updated }, 'All notifications marked as read');
    }
    m = /^user\/notifications\/([^/]+)\/read$/.exec(path);
    if (method === 'PUT' && m) {
      const n = mine.find(x => x.id === decodeURIComponent(m![1]));
      if (!n) return fail(404, 'Notification not found');
      if (!n.read_at) { n.read_at = new Date().toISOString(); save(db); }
      return ok(undefined, 'Notification marked as read');
    }
    m = /^user\/notifications\/([^/]+)$/.exec(path);
    if (m && (method === 'GET' || method === 'DELETE')) {
      const id = decodeURIComponent(m[1]);
      const n = mine.find(x => x.id === id);
      if (!n) return fail(404, 'Notification not found');
      if (method === 'GET') return ok(notificationOut(n));
      db.notifications = (db.notifications ?? []).filter(x => x.id !== id); save(db);
      return ok(undefined, 'Notification deleted');
    }
    m = /^user\/subscriptions\/(\d+)$/.exec(path);
    if (method === 'GET' && m) {
      const x = (db.modern ?? []).find(r => r.id === Number(m![1]) && r.user_id === me.id);
      return x ? ok(modernOut(x)) : fail(404, L('Not found', 'غير موجود'));
    }
    if (method === 'GET' && path === 'user/subscriptions') {
      db.orders.filter(o => o.user_id === me.id).forEach(o => settle(db, o));
      const legacy = db.subs.filter(x => x.user_id === me.id).map(x => {
        const p = pkg(x.package_id);
        return {
          // category.name is a JSON *string* here, as in the real API (contract §6).
          id: x.id, package_id: x.package_id, package: { id: x.package_id, price: p?.price ?? 0, category: p ? { id: p.category.id, name: JSON.stringify({ en: p.category.name, ar: p.category.name }) } : null },
          start_at: toSql(new Date(x.start_at)), expire_at: toSql(new Date(x.expire_at)), is_active: new Date(x.expire_at).getTime() > Date.now(),
          ...(() => {
            // COALESCE(package_orders.price, packages.price), as the API joins the completed order.
            const o = db.orders.find(q => q.user_id === me.id && q.package_id === x.package_id && q.activated && q.outcome === 'completed');
            return { package_price: p?.price ?? 0, paid_amount: o?.price ?? p?.price ?? 0, original_price: o?.original_price ?? p?.price ?? 0, discount_amount: o?.discount_amount ?? 0 };
          })(),
        };
      });
      const modern = (db.modern ?? []).filter(x => x.user_id === me.id).map(modernOut);
      return ok({ subscriptions: modern, legacy_subscriptions: legacy, pagination: { current_page: 1, last_page: 1, per_page: 50, total: modern.length } });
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
  const form = typeof FormData !== 'undefined' && init.body instanceof FormData ? init.body : undefined;
  if (typeof init.body === 'string') { try { body = JSON.parse(init.body) as Record<string, unknown>; } catch { body = {}; } }
  // eslint-disable-next-line no-console
  console.info('[mock api]', init.method, path, init.headers['X-Workspace']);
  return handle(init.method, path, u.searchParams, body, init.headers, form);
};
