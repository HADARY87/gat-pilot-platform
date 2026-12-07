/**
 * Detects whether a Supabase Auth error indicates the user's email has not been confirmed yet.
 */
export function isEmailNotConfirmedError(rawMessage: string): boolean {
  const lower = rawMessage.toLowerCase();
  return (
    lower.includes('email not confirmed') ||
    lower.includes('not confirmed') ||
    lower.includes('confirm your email')
  );
}

/**
 * Maps common backend/RPC English error strings into friendly Arabic user messages.
 */
export function mapAuthErrorToArabic(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();

  if (lower.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (lower.includes('email not confirmed')) {
    return 'يرجى تأكيد بريدك الإلكتروني أولاً عبر الرابط المرسل إليك، ثم المحاولة مجدداً.';
  }
  if (lower.includes('user already registered')) {
    return 'هذا البريد الإلكتروني مسجّل مسبقاً. يمكنك تسجيل الدخول مباشرة.';
  }
  if (lower.includes('password should be at least')) {
    return 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'تم إرسال محاولات كثيرة مؤخراً؛ يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
  }
  if (lower.includes('invalid access code')) {
    return 'رمز التفعيل غير صحيح؛ يرجى التأكد من الأحرف والأرقام وإعادة المحاولة.';
  }
  if (lower.includes('access code expired')) {
    return 'انتهت صلاحية رمز التفعيل هذا.';
  }
  if (lower.includes('access code usage limit reached')) {
    return 'تم استهلاك الحد الأقصى لعدد استخدامات هذا الرمز.';
  }
  if (lower.includes('plan inactive')) {
    return 'الباقة المرتبطة بهذا الرمز غير متاحة حالياً.';
  }

  return rawMessage || 'حدث خطأ غير متوقع؛ يرجى المحاولة لاحقاً.';
}
