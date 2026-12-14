import { describe, expect, it } from 'vitest';
import { formatNumber } from '../src/calc/format';

describe('formatNumber', () => {
  it('rounds float noise', () => {
    expect(formatNumber(0.1 + 0.2)).toBe('0.3');
    expect(formatNumber(1 / 3)).toBe('0.333333333333');
  });
  it('formats integers and trims zeros', () => {
    expect(formatNumber(42)).toBe('42');
    expect(formatNumber(100)).toBe('100');
    expect(formatNumber(2.5)).toBe('2.5');
    expect(formatNumber(999999999999)).toBe('999999999999');
  });
  it('handles negatives and -0', () => {
    expect(formatNumber(-1.5)).toBe('-1.5');
    expect(formatNumber(-0)).toBe('0');
    expect(formatNumber(-1e-20 * 0)).toBe('0');
  });
  it('uses exponent notation for large and small values', () => {
    expect(formatNumber(1e12)).toBe('1e+12');
    expect(formatNumber(1.5e21)).toBe('1.5e+21');
    expect(formatNumber(-2.5e15)).toBe('-2.5e+15');
    expect(formatNumber(1e-7)).toBe('1e-7');
    expect(formatNumber(1.23e-10)).toBe('1.23e-10');
    expect(formatNumber(0.000001)).toBe('0.000001');
    expect(formatNumber(999999999999.9)).toBe('1e+12');
  });
  it('handles non-finite values', () => {
    expect(formatNumber(NaN)).toBe('NaN');
    expect(formatNumber(Infinity)).toBe('Infinity');
    expect(formatNumber(-Infinity)).toBe('-Infinity');
  });
});
