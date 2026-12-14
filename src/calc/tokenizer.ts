export type TokenType = 'num' | 'id' | 'op' | 'lparen' | 'rparen' | 'comma' | 'semi' | 'assign' | 'eof';

export interface Token { type: TokenType; text: string; pos: number; value?: number }

export type TokenizeResult =
  | { ok: true; tokens: Token[] }
  | { ok: false; error: string; pos: number };

const isDigit = (c: string) => c >= '0' && c <= '9';
const isIdStart = (c: string) => /[A-Za-z_]/.test(c);
const isIdPart = (c: string) => /[A-Za-z0-9_]/.test(c);

export function tokenize(input: string): TokenizeResult {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const c = input[i];
    if (/\s/.test(c)) { i++; continue; }
    const start = i;
    if (isDigit(c) || (c === '.' && i + 1 < input.length && isDigit(input[i + 1]))) {
      while (i < input.length && isDigit(input[i])) i++;
      if (input[i] === '.') {
        i++;
        while (i < input.length && isDigit(input[i])) i++;
      }
      if (input[i] === '.') {
        return { ok: false, error: `Invalid number at position ${start + 1}: too many decimal points`, pos: start };
      }
      const text = input.slice(start, i);
      tokens.push({ type: 'num', text, pos: start, value: Number(text) });
    } else if (isIdStart(c)) {
      while (i < input.length && isIdPart(input[i])) i++;
      tokens.push({ type: 'id', text: input.slice(start, i), pos: start });
    } else if ('+-*/%^!'.includes(c)) {
      tokens.push({ type: 'op', text: c, pos: start }); i++;
    } else if (c === '(') { tokens.push({ type: 'lparen', text: c, pos: start }); i++; }
    else if (c === ')') { tokens.push({ type: 'rparen', text: c, pos: start }); i++; }
    else if (c === ',') { tokens.push({ type: 'comma', text: c, pos: start }); i++; }
    else if (c === ';') { tokens.push({ type: 'semi', text: c, pos: start }); i++; }
    else if (c === '=') { tokens.push({ type: 'assign', text: c, pos: start }); i++; }
    else {
      return { ok: false, error: `Unexpected character '${c}' at position ${start + 1}`, pos: start };
    }
  }
  tokens.push({ type: 'eof', text: '', pos: input.length });
  return { ok: true, tokens };
}
