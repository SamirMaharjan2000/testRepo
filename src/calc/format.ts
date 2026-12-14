/**
 * Format a number for display with ~12 significant digits.
 *
 * - Rounds to 12 significant digits, so 0.1 + 0.2 shows "0.3".
 * - Trailing zeros are trimmed; integers have no decimal point.
 * - Values with |n| >= 1e12 or |n| < 1e-6 use exponent notation (e.g. "1.5e+21", "1e-7").
 * - -0 is shown as "0".
 * - Non-finite values return "NaN", "Infinity" or "-Infinity" (callers treat these as errors).
 */
export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  const r = Number(n.toPrecision(12));
  if (r === 0) return '0';
  const abs = Math.abs(r);
  if (abs >= 1e12 || abs < 1e-6) {
    const [mant, exp] = r.toExponential(11).split('e');
    const m = mant.includes('.') ? mant.replace(/\.?0+$/, '') : mant;
    return `${m}e${exp}`;
  }
  return String(r);
}
