import { describe, it, expect } from 'vitest';
import { evaluate, type EvalContext } from '../src/calc/evaluate';

const ctx = (o: Partial<EvalContext> = {}): EvalContext => ({ vars: {}, ans: 0, angle: 'rad', ...o });
const val = (s: string, c = ctx()) => {
  const r = evaluate(s, c);
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const err = (s: string, c = ctx()) => {
  const r = evaluate(s, c);
  expect(r.ok).toBe(false);
  if (r.ok) throw new Error('unreachable');
  expect(r.error.length).toBeGreaterThan(0);
  return r.error;
};

describe('precedence', () => {
  it.each([
    ['2+3*4', 14], ['(2+3)*4', 20], ['-2^2', -4], ['2^3^2', 512],
    ['3!^2', 36], ['7 % 3', 1], ['1;2;3', 3],
  ])('%s = %d', (s, v) => expect(val(s)).toBe(v));
});

describe('variables and ans', () => {
  it('x = 5; 2*x', () => expect(val('x = 5; 2*x')).toBe(10));
  it('persists assignments in returned vars', () => {
    const r = evaluate('x = 5; y = x + 1', ctx({ vars: { z: 1 } }));
    expect(r).toEqual({ ok: true, value: 6, vars: { z: 1, x: 5, y: 6 } });
    const r2 = evaluate('x * y', ctx({ vars: (r as any).vars }));
    expect(r2).toMatchObject({ ok: true, value: 30 });
  });
  it('uses ans', () => expect(val('ans * 2', ctx({ ans: 21 }))).toBe(42));
});

describe('functions and constants', () => {
  it.each([
    ['sin(0)', 0], ['cos(0)', 1], ['tan(0)', 0], ['asin(0)', 0], ['acos(1)', 0], ['atan(0)', 0],
    ['sinh(0)', 0], ['cosh(0)', 1], ['tanh(0)', 0], ['ln(e)', 1], ['log(1000)', 3], ['log2(8)', 3],
    ['sqrt(16)', 4], ['cbrt(27)', 3], ['abs(-3)', 3], ['exp(0)', 1], ['floor(2.7)', 2],
    ['ceil(2.1)', 3], ['round(2.5)', 3],
  ])('%s = %d', (s, v) => expect(val(s)).toBeCloseTo(v, 12));
  it('constants', () => {
    expect(val('pi')).toBe(Math.PI);
    expect(val('e')).toBe(Math.E);
    expect(val('2*pi')).toBeCloseTo(2 * Math.PI, 12);
  });
});

describe('angle mode', () => {
  it('radians', () => expect(val('sin(pi/2)')).toBeCloseTo(1, 12));
  it('degrees', () => {
    const d = ctx({ angle: 'deg' });
    expect(val('sin(90)', d)).toBeCloseTo(1, 12);
    expect(val('cos(90)', d)).toBe(0);
    expect(val('tan(45)', d)).toBeCloseTo(1, 12);
    expect(val('asin(1)', d)).toBeCloseTo(90, 12);
    expect(val('acos(0)', d)).toBeCloseTo(90, 12);
    expect(val('atan(1)', d)).toBeCloseTo(45, 12);
  });
  it('toggle changes results; hyperbolic unaffected', () => {
    expect(val('sin(90)', ctx({ angle: 'deg' }))).not.toBeCloseTo(val('sin(90)'), 3);
    expect(val('sinh(1)', ctx({ angle: 'deg' }))).toBe(val('sinh(1)'));
  });
});

describe('errors', () => {
  it('division by zero', () => expect(err('1/0')).toMatch(/zero/i));
  it('modulo by zero', () => expect(err('5 % 0')).toMatch(/zero/i));
  it('sqrt(-1)', () => err('sqrt(-1)'));
  it('log(0)', () => err('log(0)'));
  it('asin(2)', () => err('asin(2)'));
  it('factorial negative', () => err('(-1)!'));
  it('factorial non-integer', () => err('2.5!'));
  it('factorial huge', () => err('1000000000!'));
  it('undefined variable', () => expect(err('q + 1')).toMatch(/undefined/i));
  it('unknown function', () => expect(err('foo(1)')).toMatch(/unknown/i));
  it('wrong arity', () => { err('sin()'); err('sin(1,2)'); });
  it('assignment to pi/e/ans/function', () => {
    err('pi = 3'); err('e = 3'); err('ans = 3'); err('sin = 3');
  });
  it('overflow is non-finite', () => { err('10^400'); err('exp(1000)'); err('170! * 170!'); });
  it('propagates parser errors', () => { err('2 +'); err('(1'); err('2pi'); err(''); });
  it('never throws on odd input', () => {
    expect(() => evaluate('('.repeat(100000), ctx())).not.toThrow();
    expect(() => evaluate(undefined as any, ctx())).not.toThrow();
  });
});

describe('purity and rollback', () => {
  it('ctx unchanged on success and failure', () => {
    const c = ctx({ vars: { a: 1 }, ans: 3 });
    const snap = JSON.stringify(c);
    evaluate('a = 2; b = 3', c);
    evaluate('a = 2; 1/0', c);
    expect(JSON.stringify(c)).toBe(snap);
  });
  it('multi-statement failure returns no vars', () => {
    const r = evaluate('x = 5; y = 1/0', ctx());
    expect(r.ok).toBe(false);
    expect('vars' in r).toBe(false);
  });
});
