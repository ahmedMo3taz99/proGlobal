/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API base, e.g. https://v2.api.pro-traders-group.com/api/v1 */
  readonly VITE_API_URL?: string;
  /** "1" serves the storefront from local fixtures (never enable in production). */
  readonly VITE_MOCK_API?: string;
  /** "1" turns on accounts, checkout and payments; anything else = marketing site only. */
  readonly VITE_STORE_ENABLED?: string;
  /** "1" enables /register and /forgot-password (needs the WhatsApp OTP sender). */
  readonly VITE_SIGNUP_ENABLED?: string;
  readonly VITE_WHATSAPP?: string;
  readonly VITE_EMAIL?: string;
  readonly VITE_COMPANY_REG?: string;
  readonly VITE_COMPANY_ADDRESS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
