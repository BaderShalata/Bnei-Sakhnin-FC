import { describe, expect, it } from 'vitest';

import { shekelsToMinor } from './money';

/**
 * The one piece of arithmetic on the tickets page that can lose money.
 *
 * A ticket manager types shekels; the database stores agorot. Getting this wrong by a factor
 * of ten is not a rendering bug — it is the club selling a ₪45 ticket for ₪4.50, five hundred
 * times, before anyone notices.
 */
describe('shekels to agorot', () => {
  it('converts a whole number', () => {
    expect(shekelsToMinor('45')).toBe(4500);
  });

  it('converts one decimal place as tens of agorot, not units', () => {
    // "45.5" is forty-five shekels fifty, not forty-five and five agorot.
    expect(shekelsToMinor('45.5')).toBe(4550);
  });

  it('converts two decimal places', () => {
    expect(shekelsToMinor('45.05')).toBe(4505);
  });

  it('does not lose an agora to floating point', () => {
    // 19.99 * 100 is 1998.9999999999998 in IEEE 754. Truncating would price every one of
    // these a agora light.
    expect(shekelsToMinor('19.99')).toBe(1999);
    expect(shekelsToMinor('0.29')).toBe(29);
    expect(shekelsToMinor('8.7')).toBe(870);
  });

  it('accepts a free ticket', () => {
    expect(shekelsToMinor('0')).toBe(0);
  });

  it('refuses what is not a price', () => {
    // Null rather than NaN or zero: a zero here would put tickets on sale for nothing.
    expect(shekelsToMinor('')).toBeNull();
    expect(shekelsToMinor('abc')).toBeNull();
    expect(shekelsToMinor('45.999')).toBeNull();
    expect(shekelsToMinor('-45')).toBeNull();
    expect(shekelsToMinor('4 5')).toBeNull();
  });

  it('tolerates surrounding whitespace', () => {
    expect(shekelsToMinor('  45.50  ')).toBe(4550);
  });
});
