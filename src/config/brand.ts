export const BRAND_NAME_AR = 'منصة الصفوة التعليمية';
export const OFFICIAL_SUPPORT_EMAIL = 'alsafwa.platform87@gmail.com';
/** Optional full international WhatsApp number without '+' (e.g. 9665XXXXXXXX). Empty when unconfigured. */
export const OFFICIAL_SUPPORT_WHATSAPP_PHONE = (
  import.meta.env.VITE_SUPPORT_WHATSAPP_PHONE ?? ''
).replace(/\D/g, '');
