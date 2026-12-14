/** Pure evaluator: evaluate(input, ctx) never throws and never mutates ctx. */
import { parse } from './parser';
import type { Expr } from './ast';

export type AngleMode = 'rad' | 'deg';
export interface EvalContext { vars: Record<string, number>; ans: number; angle: AngleMode }
export type EvalResult =
  | { ok: true; value: number; vars: Record<string, number> }
  | { ok: false; error: string };

class EvalError extends Error {}
const fail = (msg: string): never => { throw new EvalError(msg); };

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };
const MAX_FACTORIAL = 170;
const DEG = Math.PI / 180;

/** Snap floating-point noise (e.g. cos(90deg) = 6e-17) to zero. */
const clean = (x: number) => (Math.abs(x) < 1e-15 ? 0 : x);

const domain = (name: string, ok: boolean, x: number): number =>
  ok ? x : fail(`Domain error: ${name}() is not defined for this argument`);

type Fn = (x: number, angle: AngleMode) => number;
const FUNCTIONS: Record<string, Fn> = {
  sin: (x, a) => (a === 'deg' ? clean(Math.sin(x * DEG)) : Math.sin(x)),
  cos: (x, a) => (a === 'deg' ? clean(Math.cos(x * DEG)) : Math.cos(x)),
  tan: (x, a) => {
    if (a === 'deg') {
      if (Math.abs(x % 180) === 90) fail('Domain error: tan() is undefined at this angle');
      return clean(Math.tan(x * DEG));
    }
    return Math.tan(x);
  },
  asin: (x, a) => { domain('asin', x >= -1 && x <= 1, x); const r = Math.asin(x); return a === 'deg' ? r / DEG : r; },
  acos: (x, a) => { domain('acos', x >= -1 && x <= 1, x); const r = Math.acos(x); return a === 'deg' ? r / DEG : r; },
  atan: (x, a) => { const r = Math.atan(x); return a === 'deg' ? r / DEG : r; },
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  ln: (x) => domain('ln', x > 0, Math.log(x)),
  log: (x) => domain('log', x > 0, Math.log10(x)),
  log2: (x) => domain('log2', x > 0, Math.log2(x)),
  sqrt: (x) => domain('sqrt', x >= 0, Math.sqrt(x)),
  cbrt: Math.cbrt,
  abs: Math.abs,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
};

const has = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0) fail('Factorial is only defined for non-negative integers');
  if (n > MAX_FACTORIAL) fail('Result is too large (factorial overflow)');
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

function evalExpr(e: Expr, vars: Record<string, number>, ctx: EvalContext): number {
  const go = (x: Expr) => evalExpr(x, vars, ctx);
  let r: number;
  switch (e.type) {
    case 'number': r = e.value; break;
    case 'variable':
      if (e.name === 'ans') r = ctx.ans;
      else if (has(CONSTANTS, e.name)) r = CONSTANTS[e.name];
      else if (has(vars, e.name)) r = vars[e.name];
      else if (has(FUNCTIONS, e.name)) return fail(`'${e.name}' is a function; call it as ${e.name}(...)`);
      else return fail(`Undefined variable '${e.name}'`);
      break;
    case 'neg': r = -go(e.operand); break;
    case 'factorial': r = factorial(go(e.operand)); break;
    case 'call': {
      if (!has(FUNCTIONS, e.name)) return fail(`Unknown function '${e.name}'`);
      if (e.args.length !== 1) {
        return fail(`Function '${e.name}' expects 1 argument but got ${e.args.length}`);
      }
      r = FUNCTIONS[e.name](go(e.args[0]), ctx.angle);
      break;
    }
    case 'binary': {
      const a = go(e.left);
      const b = go(e.right);
      switch (e.op) {
        case '+': r = a + b; break;
        case '-': r = a - b; break;
        case '*': r = a * b; break;
        case '/': r = b === 0 ? fail('Division by zero') : a / b; break;
        case '%': r = b === 0 ? fail('Division by zero (modulo by zero)') : a % b; break;
        case '^':
          if (a === 0 && b < 0) fail('Division by zero (zero raised to a negative power)');
          r = Math.pow(a, b);
          if (Number.isNaN(r)) fail('Domain error: result of power is not a real number');
          break;
      }
      break;
    }
  }
  if (!Number.isFinite(r)) fail('Result is not finite (overflow or undefined)');
  return r;
}

export function evaluate(input: string, ctx: EvalContext): EvalResult {
  try {
    const parsed = parse(input);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const vars: Record<string, number> = { ...ctx.vars };
    let value = 0;
    for (const st of parsed.ast.statements) {
      if (st.type === 'assign') {
        if (st.name === 'ans' || has(CONSTANTS, st.name) || has(FUNCTIONS, st.name)) {
          return { ok: false, error: `Cannot assign to '${st.name}'` };
        }
        value = evalExpr(st.value, vars, ctx);
        vars[st.name] = value;
      } else {
        value = evalExpr(st, vars, ctx);
      }
    }
    return { ok: true, value, vars };
  } catch (err) {
    if (err instanceof EvalError) return { ok: false, error: err.message };
    return { ok: false, error: 'Expression is too complex to evaluate' };
  }
}
