import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  BRAND_PRIMARY,
  isRtl,
  renderDuplicateRegistrationEmail,
  renderVerificationEmail,
  type Locale,
} from './mail.templates';

const LOCALES: Locale[] = ['ar', 'he', 'en'];

describe('email templates', () => {
  it.each(LOCALES)('renders a verification email in %s', (locale) => {
    const email = renderVerificationEmail(locale, 'https://api.test/verify?token=abc');
    expect(email.subject).not.toBe('');
    expect(email.html).toContain('https://api.test/verify?token=abc');
    expect(email.text).toContain('https://api.test/verify?token=abc');
    expect(email.html).toContain(`lang="${locale}"`);
  });

  it.each(LOCALES)('sets the correct text direction for %s', (locale) => {
    const email = renderVerificationEmail(locale, 'https://api.test/v');
    const expected = isRtl(locale) ? 'rtl' : 'ltr';
    expect(email.html).toContain(`dir="${expected}"`);
  });

  it('treats Arabic and Hebrew as right-to-left and English as left-to-right', () => {
    expect(isRtl('ar')).toBe(true);
    expect(isRtl('he')).toBe(true);
    expect(isRtl('en')).toBe(false);
  });

  it('never uses left/right alignment, which breaks under RTL', () => {
    // `text-align: left` is the classic RTL bug: it looks correct in English and wrong in
    // Arabic. Directional properties (start/end) are required — DESIGN_SYSTEM.md.
    for (const locale of LOCALES) {
      const email = renderVerificationEmail(locale, 'https://api.test/v');
      expect(email.html).not.toMatch(/text-align:\s*(left|right)/);
    }
  });

  it('uses the brand red from the design tokens, not an invented one', () => {
    // Read from tokens.json rather than hardcoded here, so this fails if the two drift —
    // which is the entire reason the constant is allowed to be duplicated at all.
    const tokens = JSON.parse(
      readFileSync(
        join(
          __dirname,
          '..',
          '..',
          '..',
          '..',
          '..',
          'packages',
          'design-tokens',
          'tokens.json',
        ),
        'utf8',
      ),
    ) as { color: { red: { '500': { $value: string } } } };

    expect(BRAND_PRIMARY).toBe(tokens.color.red['500'].$value);
    expect(renderVerificationEmail('ar', 'https://api.test/v').html).toContain(BRAND_PRIMARY);
  });

  describe('duplicate registration notice', () => {
    it.each(LOCALES)('contains no link or token in %s', (locale) => {
      // This email goes to someone who did NOT initiate the request. If it carried an
      // actionable link, triggering it would become a way to attack the real owner.
      const email = renderDuplicateRegistrationEmail(locale);
      expect(email.html).not.toContain('http');
      expect(email.text).not.toContain('http');
      expect(email.html).not.toContain('token');
    });

    it('states plainly that nothing changed', () => {
      const email = renderDuplicateRegistrationEmail('en');
      expect(email.text.toLowerCase()).toContain('unchanged');
    });
  });

  it('escapes HTML in the action URL', () => {
    const email = renderVerificationEmail('en', 'https://api.test/v?a="><script>x</script>');
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&quot;');
  });
});
