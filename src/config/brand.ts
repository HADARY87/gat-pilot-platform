export const BRAND_NAME_AR = 'منصة الصفوة التعليمية';
export const OFFICIAL_SUPPORT_EMAIL = 'alsafwa.platform87@gmail.com';
/** Centralized public base URL (configurable via VITE_APP_BASE_URL for staging/production custom domains). */
export const APP_BASE_URL = (
  import.meta.env.VITE_APP_BASE_URL ??
  (typeof window !== 'undefined' ? window.location.origin : '')
)
  .trim()
  .replace(/\/+$/, '');
/** Optional full international WhatsApp number without '+' (e.g. 9665XXXXXXXX). Empty when unconfigured. */
export const OFFICIAL_SUPPORT_WHATSAPP_PHONE = (
  import.meta.env.VITE_SUPPORT_WHATSAPP_PHONE ?? ''
).replace(/\D/g, '');
