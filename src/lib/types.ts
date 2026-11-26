// Shapes returned by the shared Laravel API (v1). Only the fields this site
// reads are typed; everything else is ignored.

export type Lang = 'ar' | 'en';

/** Laravel envelope: { success, message?, data?, errors? } */
export interface Envelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  errors?: Record<string, string[] | string>;
}

export interface Paginated<T> {
  items: T[];
  pagination: { current_page: number; last_page: number; per_page: number; total: number };
}

/** Package.time values used by the API (see OrderController::calculatePackageTime). */
export type PackageTime =
  | '1month' | '3month' | '6month' | '12month' | '24month' | '36month' | '48month'
  | 'customize' | 'lefttime' | string;

export interface ApiPackage {
  id: number;
  /** Always null for bot plans — show the product name + time. */
  name: string | null;
  description?: string | null;
  price: number;
  time: PackageTime;
  is_featured?: boolean;
  features?: { ar: string[]; en: string[] };
  category?: { id: number; name: string } | null;
}

export interface ApiProduct {
  id: number;
  name: string;
  price: number;
  packages?: ApiPackage[];
}

export interface ApiUser {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  username?: string;
  avatar?: string | null;
  created_at?: string;
}

export interface AuthResult {
  user: ApiUser;
  token: string;
  token_type?: string;
}

export interface RegisterStart {
  requires_verification: boolean;
  verification_id: string;
  /** Only returned by a local/debug API when WhatsApp is not configured. */
  debug_otp?: string;
}

export interface ForgotSendResult { verification_id: string; debug_otp?: string }
export interface ForgotVerifyResult { reset_token: string }
export interface PasswordSetResult { token: string }

export type PaymentMethodCode = 'ngenius' | 'arrows';

export interface PaymentMethod {
  id: number;
  code: PaymentMethodCode | string;
  name: string | Record<string, string>;
  is_active: boolean;
}

/** GET public/promotion-popup → data.coupon_offer (null when no live offer). */
export interface CouponOffer {
  code: string;
  value: number;
  value_type: 'percent' | 'fixed' | string;
  ends_at: string;
  once_per_customer?: boolean;
  bonus_days?: number | null;
}

export interface CouponCheck {
  original_price: number;
  discount_amount: number;
  final_price: number;
  coupon?: { code?: string };
}

export interface CreateOrderBody {
  package_id: number;
  payment_method: PaymentMethodCode;
  coupon_code?: string | null;
  /** Arrows (crypto) receiver currency, e.g. USDT_TRC20. */
  currency?: string;
  return_url?: string;
  customer_name?: string;
  customer_email?: string;
  customer_phone?: string;
  customer_country_code?: string;
}

export interface CreatedOrder {
  order_id: number;
  order_number: string;
  price: number;
  original_price?: number;
  discount_amount?: number;
  payment_url: string | null;
  redirect_url?: string | null;
  activated?: boolean;
  payment_currency?: string;
  payment_amount?: number;
  payment_amount_usd?: number;
  package?: { id: number; name: string | null; price: number };
}

export type PaymentStatus =
  | 'pending' | 'completed' | 'success' | 'failed' | 'cancelled' | 'canceled'
  | 'expired' | 'insufficient_amount' | 'error' | string;

export interface OrderStatus {
  id: number;
  order_number: string;
  payment_status: PaymentStatus;
  payment_method: string | null;
  price: number | string;
  original_price?: number | string | null;
  discount_amount?: number | string | null;
  required_amount?: number;
  paid_amount?: number | null;
  package?: { id: number; name: string | Record<string, string> | null; category?: { id: number; name: string | Record<string, string> } | null } | null;
}

export interface PackageOrder {
  id: number;
  order_number: string;
  package?: ApiPackage;
  price: number;
  original_price: number;
  discount_amount: number;
  payment_method: string | null;
  payment_status: PaymentStatus;
  transaction_id?: string | null;
  date?: string | null;
  created_at?: string;
}

export interface OrdersResponse {
  package_orders?: Paginated<PackageOrder>;
}

export interface Subscription {
  id: number;
  package?: ApiPackage;
  start_date?: string | null;
  end_date?: string | null;
  status?: string;
  is_active: boolean;
  days_remaining?: number;
  paid_amount?: number;
}

/** Rows from user_packages — what a paid package order actually activates. */
export interface LegacySubscription {
  id: number;
  package_id: number;
  package?: { id: number; price: number; category?: { id: number; name: string | Record<string, string> } | null };
  start_at: string | null;
  expire_at: string | null;
  is_active: boolean;
  paid_amount?: number;
}

export interface SubscriptionsResponse {
  subscriptions: Subscription[];
  legacy_subscriptions: LegacySubscription[];
}
