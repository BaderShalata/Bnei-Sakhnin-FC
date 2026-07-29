/**
 * Transactional email templates.
 *
 * Arabic first, then Hebrew, then English — the club's language order, not an
 * afterthought (docs/DESIGN_SYSTEM.md). Arabic and Hebrew render right-to-left, which for
 * email means `dir="rtl"` on the container and `text-align: start`, never `left`.
 *
 * Deliberately plain HTML with inline styles: email clients strip <style> blocks, ignore
 * flexbox, and have no CSS custom property support, so the design tokens cannot be used
 * here directly. The brand colours below are duplicated from packages/design-tokens and a
 * test asserts they stay in step.
 */

export type Locale = 'ar' | 'he' | 'en';

export const RTL_LOCALES: readonly Locale[] = ['ar', 'he'];

export function isRtl(locale: Locale): boolean {
  return RTL_LOCALES.includes(locale);
}

/**
 * Bnei Sakhnin red, mirroring design-tokens `color.red.500`.
 *
 * Duplicated rather than imported because email HTML cannot use CSS custom properties —
 * clients strip them — so the literal has to appear inline. A test asserts it still equals
 * the token value, because a duplicated constant with no check is how brand drift starts.
 *
 * This value was #C8102E until the design tokens landed: an invented colour that was never
 * the club's. The authoritative red is sampled from the crest (DESIGN_SYSTEM.md §1.2).
 */
export const BRAND_PRIMARY = '#D80000';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

interface Strings {
  subject: string;
  heading: string;
  body: string;
  action?: string;
  footer: string;
  /** Shown when there is no button — e.g. the "someone tried to register" notice. */
  note?: string;
}

function layout(locale: Locale, strings: Strings, actionUrl?: string): string {
  const dir = isRtl(locale) ? 'rtl' : 'ltr';
  const align = 'start';

  const button =
    strings.action && actionUrl
      ? `<tr><td style="padding:24px 0;text-align:${align};">
           <a href="${escapeHtml(actionUrl)}"
              style="background:${BRAND_PRIMARY};color:#ffffff;text-decoration:none;
                     padding:14px 28px;border-radius:8px;display:inline-block;
                     font-weight:600;font-size:16px;">${escapeHtml(strings.action)}</a>
         </td></tr>`
      : '';

  const note = strings.note
    ? `<tr><td style="padding:8px 0;color:#555555;font-size:14px;text-align:${align};">
         ${escapeHtml(strings.note)}</td></tr>`
    : '';

  return `<!doctype html>
<html lang="${locale}" dir="${dir}">
<body style="margin:0;padding:0;background:#f5f5f5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="background:#f5f5f5;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="max-width:560px;background:#ffffff;border-radius:12px;padding:32px;
                    font-family:-apple-system,'Segoe UI',Tahoma,Arial,sans-serif;
                    direction:${dir};">
        <tr><td style="text-align:${align};">
          <div style="color:${BRAND_PRIMARY};font-weight:700;font-size:20px;
                      padding-bottom:16px;">${escapeHtml(strings.heading)}</div>
        </td></tr>
        <tr><td style="color:#222222;font-size:16px;line-height:1.6;text-align:${align};">
          ${escapeHtml(strings.body)}
        </td></tr>
        ${button}
        ${note}
        <tr><td style="padding-top:24px;border-top:1px solid #eeeeee;color:#888888;
                       font-size:13px;text-align:${align};">
          ${escapeHtml(strings.footer)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function plainText(strings: Strings, actionUrl?: string): string {
  return [
    strings.heading,
    '',
    strings.body,
    ...(actionUrl ? ['', actionUrl] : []),
    ...(strings.note ? ['', strings.note] : []),
    '',
    strings.footer,
  ].join('\n');
}

// ---------------------------------------------------------------------------

const VERIFY: Record<Locale, Strings> = {
  ar: {
    subject: 'تأكيد بريدك الإلكتروني — بني سخنين',
    heading: 'أهلاً بك في بني سخنين',
    body: 'لتفعيل حسابك، يرجى تأكيد بريدك الإلكتروني.',
    action: 'تأكيد البريد الإلكتروني',
    footer: 'إذا لم تقم بإنشاء هذا الحساب، يمكنك تجاهل هذه الرسالة. الرابط صالح لمدة ٢٤ ساعة.',
  },
  he: {
    subject: 'אימות כתובת הדוא״ל — בני סכנין',
    heading: 'ברוכים הבאים לבני סכנין',
    body: 'כדי להפעיל את החשבון, יש לאמת את כתובת הדוא״ל.',
    action: 'אימות כתובת דוא״ל',
    footer: 'אם לא יצרת חשבון זה, ניתן להתעלם מהודעה זו. הקישור תקף ל־24 שעות.',
  },
  en: {
    subject: 'Confirm your email — Bnei Sakhnin',
    heading: 'Welcome to Bnei Sakhnin',
    body: 'To activate your account, please confirm your email address.',
    action: 'Confirm email address',
    footer:
      'If you did not create this account you can ignore this message. The link is valid for 24 hours.',
  },
};

/**
 * Sent when someone attempts to register an address that already has an account.
 *
 * This is the other half of enumeration-safe registration: the attacker gets an
 * indistinguishable response, and the genuine owner gets the truth. It deliberately
 * contains no link and no token — receiving it must never be actionable by whoever
 * triggered it.
 */
const DUPLICATE: Record<Locale, Strings> = {
  ar: {
    subject: 'محاولة إنشاء حساب — بني سخنين',
    heading: 'لديك حساب بالفعل',
    body: 'حاول شخص ما إنشاء حساب باستخدام هذا البريد الإلكتروني. حسابك موجود بالفعل ولم يطرأ عليه أي تغيير.',
    note: 'إذا كنت أنت، يمكنك تسجيل الدخول كالمعتاد أو إعادة تعيين كلمة المرور.',
    footer: 'لم نقم بإجراء أي تغيير على حسابك.',
  },
  he: {
    subject: 'ניסיון יצירת חשבון — בני סכנין',
    heading: 'כבר יש לך חשבון',
    body: 'מישהו ניסה ליצור חשבון עם כתובת דוא״ל זו. החשבון שלך כבר קיים ולא בוצע בו שינוי.',
    note: 'אם זה היית אתה, ניתן להתחבר כרגיל או לאפס את הסיסמה.',
    footer: 'לא ביצענו כל שינוי בחשבונך.',
  },
  en: {
    subject: 'Account registration attempt — Bnei Sakhnin',
    heading: 'You already have an account',
    body: 'Someone tried to create an account with this email address. Your existing account is unchanged.',
    note: 'If this was you, sign in as usual or reset your password.',
    footer: 'We have not made any change to your account.',
  },
};

export function renderVerificationEmail(locale: Locale, verifyUrl: string): RenderedEmail {
  const strings = VERIFY[locale];
  return {
    subject: strings.subject,
    html: layout(locale, strings, verifyUrl),
    text: plainText(strings, verifyUrl),
  };
}

export function renderDuplicateRegistrationEmail(locale: Locale): RenderedEmail {
  const strings = DUPLICATE[locale];
  return {
    subject: strings.subject,
    html: layout(locale, strings),
    text: plainText(strings),
  };
}
