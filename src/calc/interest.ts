export interface InterestInput {
  principal: number;
  /** Annual rate in percent, e.g. 5 for 5%. */
  ratePercent: number;
  years: number;
  /** Compounding periods per year (default 1). */
  compoundsPerYear?: number;
}

export interface InterestResult {
  simpleInterest: number;
  simpleTotal: number;
  compoundInterest: number;
  compoundTotal: number;
}

export type InterestOutcome = { ok: true; value: InterestResult } | { ok: false; error: string };

/** Compute simple and compound interest together. */
export function calculateInterest(input: InterestInput): InterestOutcome {
  const { principal, ratePercent, years } = input;
  const n = input.compoundsPerYear ?? 1;
  if (![principal, ratePercent, years, n].every(Number.isFinite)) return { ok: false, error: 'Enter valid numbers' };
  if (principal < 0) return { ok: false, error: 'Principal must be non-negative' };
  if (years < 0) return { ok: false, error: 'Years must be non-negative' };
  if (!Number.isInteger(n) || n < 1) return { ok: false, error: 'Compounds per year must be a positive integer' };
  const r = ratePercent / 100;
  const simpleInterest = principal * r * years;
  const compoundTotal = principal * Math.pow(1 + r / n, n * years);
  if (!Number.isFinite(compoundTotal)) return { ok: false, error: 'Result out of range' };
  return {
    ok: true,
    value: {
      simpleInterest,
      simpleTotal: principal + simpleInterest,
      compoundInterest: compoundTotal - principal,
      compoundTotal,
    },
  };
}
