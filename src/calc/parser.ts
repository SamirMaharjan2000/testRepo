/**
 * Parser for the calculator language.
 *
 *   parse(input) -> { ok: true, ast: ProgramNode } | { ok: false, error: string, pos: number }
 *
 * parse never throws. Grammar (loosest to tightest):
 *   program   := statement (';' statement)* [';']      (one trailing ';' is tolerated)
 *   statement := IDENT '=' additive | additive
 *   additive  := mul (('+'|'-') mul)*
 *   mul       := unary (('*'|'/'|'%') unary)*
 *   unary     := '-' unary | power
 *   power     := postfix ['^' powerRhs]                (right-associative)
 *   powerRhs  := '-' powerRhs | power                  (so 2^-3 works)
 *   postfix   := primary '!'*
 *   primary   := NUMBER | IDENT | IDENT '(' [additive (',' additive)*] ')' | '(' additive ')'
 */
import type { BinaryOp, Expr, ParseResult, Statement } from './ast';
import { tokenize, type Token } from './tokenizer';

export type { ParseResult, ProgramNode, Expr, Statement, BinaryOp } from './ast';

class ParseError extends Error {
  constructor(message: string, public pos: number) { super(message); }
}

const describe = (t: Token) => (t.type === 'eof' ? 'end of input' : `'${t.text}'`);

class Parser {
  private i = 0;
  constructor(private tokens: Token[]) {}

  private get cur(): Token { return this.peek(); }
  private peek(): Token { return this.tokens[this.i]; }
  private next(): Token { return this.tokens[this.i++]; }
  private isOp(text: string) { return this.peek().type === 'op' && this.cur.text === text; }

  private fail(msg: string, t: Token = this.cur): never {
    throw new ParseError(`${msg} at position ${t.pos + 1}`, t.pos);
  }

  /** Error for a token that cannot follow a complete operand. */
  private unexpectedAfterOperand(): never {
    const t = this.cur;
    if (t.type === 'num' || t.type === 'id' || t.type === 'lparen') {
      this.fail(`Implicit multiplication is not supported (found ${describe(t)} after an operand); use '*'`);
    }
    if (t.type === 'rparen') this.fail("Unbalanced parentheses: unexpected ')'");
    this.fail(`Unexpected ${describe(t)}`);
  }

  program(): Statement[] {
    const statements: Statement[] = [];
    if (this.peek().type === 'eof') this.fail('Empty input');
    for (;;) {
      if (this.peek().type === 'semi') this.fail("Empty statement before ';'");
      statements.push(this.statement());
      if (this.peek().type === 'eof') break;
      if (this.peek().type === 'semi') {
        this.next();
        if (this.peek().type === 'eof') break; // trailing ';'
        continue;
      }
      this.unexpectedAfterOperand();
    }
    return statements;
  }

  private statement(): Statement {
    if (this.peek().type === 'id' && this.tokens[this.i + 1].type === 'assign') {
      const name = this.next().text;
      this.next();
      if (this.peek().type === 'eof' || this.peek().type === 'semi') this.fail(`Missing value in assignment to '${name}'`);
      return { type: 'assign', name, value: this.additive() };
    }
    const e = this.additive();
    if (this.peek().type === 'assign') this.fail('Invalid assignment target: left side of "=" must be a plain name');
    return e;
  }

  private additive(): Expr {
    let left = this.mul();
    while (this.isOp('+') || this.isOp('-')) {
      const op = this.next().text as BinaryOp;
      left = { type: 'binary', op, left, right: this.mul() };
    }
    return left;
  }

  private mul(): Expr {
    let left = this.unary();
    while (this.isOp('*') || this.isOp('/') || this.isOp('%')) {
      const op = this.next().text as BinaryOp;
      left = { type: 'binary', op, left, right: this.unary() };
    }
    return left;
  }

  private unary(): Expr {
    if (this.isOp('-')) {
      this.next();
      return { type: 'neg', operand: this.unary() };
    }
    return this.power();
  }

  private power(): Expr {
    const base = this.postfix();
    if (this.isOp('^')) {
      this.next();
      return { type: 'binary', op: '^', left: base, right: this.powerRhs() };
    }
    return base;
  }

  private powerRhs(): Expr {
    if (this.isOp('-')) {
      this.next();
      return { type: 'neg', operand: this.powerRhs() };
    }
    return this.power();
  }

  private postfix(): Expr {
    let e = this.primary();
    while (this.isOp('!')) {
      this.next();
      e = { type: 'factorial', operand: e };
    }
    return e;
  }

  private primary(): Expr {
    const t = this.cur;
    switch (t.type) {
      case 'num':
        this.next();
        return { type: 'number', value: t.value as number };
      case 'id': {
        this.next();
        if (this.peek().type !== 'lparen') return { type: 'variable', name: t.text };
        this.next();
        const args: Expr[] = [];
        if (this.peek().type !== 'rparen') {
          for (;;) {
            args.push(this.additive());
            if (this.peek().type === 'comma') { this.next(); continue; }
            break;
          }
        }
        this.closeParen(t);
        return { type: 'call', name: t.text, args };
      }
      case 'lparen': {
        this.next();
        if (this.peek().type === 'rparen') this.fail('Empty parentheses');
        const e = this.additive();
        this.closeParen(t);
        return e;
      }
      case 'rparen':
        return this.fail("Unbalanced parentheses: unexpected ')'");
      case 'eof':
        return this.fail('Unexpected end of input: missing operand');
      case 'op':
        return this.fail(`Missing operand before '${t.text}'`);
      default:
        return this.fail(`Unexpected ${describe(t)}: expected a number, name or '('`);
    }
  }

  private closeParen(open: Token): void {
    if (this.peek().type === 'rparen') { this.next(); return; }
    if (this.peek().type === 'eof') this.fail("Unbalanced parentheses: missing ')'", open.type === 'id' ? this.tokens[this.i - 1] : open);
    this.unexpectedAfterOperand();
  }
}

export function parse(input: string): ParseResult {
  try {
    if (typeof input !== 'string') return { ok: false, error: 'Input must be a string', pos: 0 };
    const lexed = tokenize(input);
    if (!lexed.ok) return lexed;
    const statements = new Parser(lexed.tokens).program();
    return { ok: true, ast: { type: 'program', statements } };
  } catch (e) {
    if (e instanceof ParseError) return { ok: false, error: e.message, pos: e.pos };
    // Includes stack overflow from pathological nesting.
    return { ok: false, error: 'Expression is too complex to parse', pos: 0 };
  }
}
