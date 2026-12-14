import { describe, it, expect } from 'vitest';
import { calculateInterest } from '../src/calc/interest';

describe('calculateInterest', () => {
  it('computes simple and compound interest', () => {
    const r = calculateInterest({ principal: 1000, ratePercent: 5, years: 2 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.simpleInterest).toBeCloseTo(100);
    expect(r.value.simpleTotal).toBeCloseTo(1100);
    expect(r.value.compoundTotal).toBeCloseTo(1102.5);
    expect(r.value.compoundInterest).toBeCloseTo(102.5);
  });
  it('supports compounding frequency', () => {
    const r = calculateInterest({ principal: 1000, ratePercent: 12, years: 1, compoundsPerYear: 12 });
    expect(r.ok && r.value.compoundTotal).toBeCloseTo(1126.825, 3);
  });
  it('rejects invalid input', () => {
    expect(calculateInterest({ principal: NaN, ratePercent: 1, years: 1 }).ok).toBe(false);
    expect(calculateInterest({ principal: -1, ratePercent: 1, years: 1 }).ok).toBe(false);
    expect(calculateInterest({ principal: 1, ratePercent: 1, years: -1 }).ok).toBe(false);
    expect(calculateInterest({ principal: 1, ratePercent: 1, years: 1, compoundsPerYear: 0 }).ok).toBe(false);
  });
});
