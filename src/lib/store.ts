// Build-time switch for the storefront (accounts, checkout, payments).
// Anything other than VITE_STORE_ENABLED=1 ships the marketing site only:
// store routes redirect to /bots and plan buttons open the "Get started" form.
export const STORE_ENABLED = import.meta.env.VITE_STORE_ENABLED === '1';

/** One definition of "paid" for the callback, crypto, account and invoice pages. */
export const SUCCESS_STATUSES: ReadonlySet<string> = new Set(['completed', 'success', 'paid']);
export const FAILURE_STATUSES: ReadonlySet<string> = new Set(['failed', 'cancelled', 'canceled', 'error', 'expired', 'declined', 'insufficient_amount']);

export const isPaid = (status: unknown) => SUCCESS_STATUSES.has(String(status ?? '').toLowerCase());
export const isFailed = (status: unknown) => FAILURE_STATUSES.has(String(status ?? '').toLowerCase());
