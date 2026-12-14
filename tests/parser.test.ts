import { describe, it, expect } from 'vitest';
import { parse } from '../src/calc/parser';
import type { Expr, Statement } from '../src/calc/ast';

const n = (value: number): Expr => ({ type: 'number', value });
const v = (name: string): Expr => ({ type: 'variable', name });
const bin = (op: any, left: Expr, right: Expr): Expr => ({ type: 'binary', op, left, right });
const neg = (operand: Expr): Expr => ({ type: 'neg', operand });
const fact = (operand: Expr): Expr => ({ type: 'factorial', operand });

function stmts(src: string): Statement[] {
  const r = parse(src);
  if (!r.ok) throw new Error(r.error);
  return r.ast.statements;
}
const one = (src: string) => stmts(src)[0];

describe('precedence', () => {
  it('2+3*4', () => expect(one('2+3*4')).toEqual(bin('+', n(2), bin('*', n(3), n(4)))));
  it('(2+3)*4', () => expect(one('(2+3)*4')).toEqual(bin('*', bin('+', n(2), n(3)), n(4))));
  it('-2^2 = -(2^2)', () => expect(one('-2^2')).toEqual(neg(bin('^', n(2), n(2)))));
  it('2^3^2 right-assoc', () => expect(one('2^3^2')).toEqual(bin('^', n(2), bin('^', n(3), n(2)))));
  it('3!^2 = (3!)^2', () => expect(one('3!^2')).toEqual(bin('^', fact(n(3)), n(2))));
  it('2^3! = 2^(3!)', () => expect(one('2^3!')).toEqual(bin('^', n(2), fact(n(3)))));
  it('2^-3', () => expect(one('2^-3')).toEqual(bin('^', n(2), neg(n(3)))));
  it('unary minus binds tighter than *', () => expect(one('-2*3')).toEqual(bin('*', neg(n(2)), n(3))));
  it('7 % 3', () => expect(one('7 % 3')).toEqual(bin('%', n(7), n(3))));
  it('left-assoc minus', () => expect(one('1-2-3')).toEqual(bin('-', bin('-', n(1), n(2)), n(3))));
  it('double factorial and double negation', () => {
    expect(one('3!!')).toEqual(fact(fact(n(3))));
    expect(one('--2')).toEqual(neg(neg(n(2))));
  });
});

describe('atoms', () => {
  it('decimals', () => {
    expect(one('1.5')).toEqual(n(1.5));
    expect(one('.5')).toEqual(n(0.5));
    expect(one('5.')).toEqual(n(5));
  });
  it('identifiers are case-sensitive', () => {
    expect(one('Pi')).toEqual(v('Pi'));
    expect(one('pi')).toEqual(v('pi'));
  });
  it('function calls', () => {
    expect(one('sqrt(16)')).toEqual({ type: 'call', name: 'sqrt', args: [n(16)] });
    expect(one('f()')).toEqual({ type: 'call', name: 'f', args: [] });
    expect(one('f(1, 2+3)')).toEqual({ type: 'call', name: 'f', args: [n(1), bin('+', n(2), n(3))] });
  });
});

describe('statements', () => {
  it('semicolons', () => expect(stmts('1;2;3')).toEqual([n(1), n(2), n(3)]));
  it('assignment', () => {
    expect(stmts('x = 5; 2*x')).toEqual([
      { type: 'assign', name: 'x', value: n(5) },
      bin('*', n(2), v('x')),
    ]);
  });
  it('tolerates one trailing semicolon', () => expect(stmts('1;')).toEqual([n(1)]));
});

describe('errors', () => {
  const bad = (src: string, re?: RegExp) => {
    const r = parse(src);
    expect(r.ok, src).toBe(false);
    if (!r.ok) {
      expect(r.error.length).toBeGreaterThan(0);
      if (re) expect(r.error).toMatch(re);
    }
  };
  it('empty input', () => { bad(''); bad('   '); bad(';'); });
  it('implicit multiplication', () => {
    bad('2pi', /implicit/i);
    bad('2(3)', /implicit/i);
    bad(')(', /./);
    bad('(1)(2)', /implicit/i);
    bad('2 x', /implicit/i);
    bad('3!(2)', /implicit/i);
    bad('2 3', /implicit/i);
  });
  it('unbalanced parentheses', () => {
    bad('(1+2', /paren/i);
    bad('1+2)', /paren/i);
    bad('sqrt(4', /paren/i);
    bad(')', /paren/i);
  });
  it('stray characters', () => {
    bad('2 $ 3', /character/i);
    bad('1 # 2', /character/i);
    bad('1.2.3');
    bad('.');
  });
  it('empty operands', () => {
    bad('1+');
    bad('*2', /operand/i);
    bad('1+*2');
    bad('()', /empty/i);
    bad('2^');
    bad('x =', /assignment/i);
    bad('1;;2');
    bad('f(1,)');
  });
  it('unexpected tokens / bad assignment', () => {
    bad('2 = 3', /assignment/i);
    bad('x = y = 1');
    bad('1,2');
  });
  it('never throws', () => {
    const inputs = ['(('.repeat(50000), '-'.repeat(100000), '\u0000\uD800', 'a'.repeat(1e5), '!!!', '=;=', null as any, undefined as any];
    for (const s of inputs) expect(() => parse(s)).not.toThrow();
    let seed = 1;
    const alphabet = '0123456789.+-*/%^!(),;= abxpi_$\n';
    for (let k = 0; k < 2000; k++) {
      let s = '';
      for (let j = 0; j < 12; j++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; s += alphabet[seed % alphabet.length]; }
      const r = parse(s);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(0);
    }
  });
});
