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

export type TimeUnit = 'months' | 'years';
export type InterestType = 'simple' | 'compound';
export type Frequency = 'daily' | 'monthly' | 'quarterly' | 'half-yearly' | 'annually';

export const FREQUENCY_PER_YEAR: Record<Frequency, number> = {
  daily: 365,
  monthly: 12,
  quarterly: 4,
  'half-yearly': 2,
  annually: 1,
};

export interface InterestForm {
  principal: number;
  ratePercent: number;
  time: number;
  unit: TimeUnit;
  type: InterestType;
  frequency?: Frequency;
}

export type FormOutcome = { ok: true; value: { interest: number; total: number } } | { ok: false; error: string };

/** Calculate interest from the Interest Calculator page's form values. */
export function calculateFromForm(f: InterestForm): FormOutcome {
  if (!Number.isFinite(f.time)) return { ok: false, error: 'Enter valid numbers' };
  const years = f.unit === 'months' ? f.time / 12 : f.time;
  const r = calculateInterest({
    principal: f.principal,
    ratePercent: f.ratePercent,
    years,
    compoundsPerYear: FREQUENCY_PER_YEAR[f.frequency ?? 'annually'],
  });
  if (!r.ok) return r;
  const v = r.value;
  return f.type === 'simple'
    ? { ok: true, value: { interest: v.simpleInterest, total: v.simpleTotal } }
    : { ok: true, value: { interest: v.compoundInterest, total: v.compoundTotal } };
}
