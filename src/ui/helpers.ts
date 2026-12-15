export interface EditResult {
  text: string;
  cursor: number;
}

/** Insert `ins` replacing the selection [start, end) and place the cursor after it. */
export function insertAtCursor(text: string, start: number, end: number, ins: string): EditResult {
  const len = text.length;
  const s = Math.max(0, Math.min(start, len));
  const e = Math.max(s, Math.min(end, len));
  return { text: text.slice(0, s) + ins + text.slice(e), cursor: s + ins.length };
}

/** Delete the selection, or the character before the cursor if nothing is selected. */
export function backspaceAtCursor(text: string, start: number, end: number): EditResult {
  const len = text.length;
  const s = Math.max(0, Math.min(start, len));
  const e = Math.max(s, Math.min(end, len));
  if (e > s) return { text: text.slice(0, s) + text.slice(e), cursor: s };
  if (s === 0) return { text, cursor: 0 };
  return { text: text.slice(0, s - 1) + text.slice(s), cursor: s - 1 };
}

/** Text to insert for a memory value; negatives are parenthesised. */
export function memoryInsertText(n: number): string {
  return n < 0 ? `(${n})` : String(n);
}

const TOOLTIPS: Record<string, string> = {
  sin: 'Sine', cos: 'Cosine', tan: 'Tangent',
  asin: 'Inverse sine', acos: 'Inverse cosine', atan: 'Inverse tangent',
  sinh: 'Hyperbolic sine', cosh: 'Hyperbolic cosine', tanh: 'Hyperbolic tangent',
  ln: 'Natural logarithm', log: 'Base-10 logarithm', log2: 'Base-2 logarithm',
  sqrt: 'Square root', cbrt: 'Cube root', abs: 'Absolute value', exp: 'e raised to a power',
  floor: 'Round down', ceil: 'Round up', round: 'Round to nearest integer',
  pi: 'Insert pi (3.14159…)', e: "Insert Euler's number e", ans: 'Insert the previous answer',
  ';': 'Separate statements', '=': 'Assign a variable (e.g. x=5)', '!': 'Factorial',
  '(': 'Open parenthesis', ')': 'Close parenthesis', '^': 'Power', '%': 'Percent',
  '/': 'Divide', '*': 'Multiply', '-': 'Subtract', '+': 'Add', '.': 'Decimal point',
  ',': 'Argument separator',
  C: 'Clear the expression', '⌫': 'Delete the previous character', '=Enter': 'Evaluate the expression',
  'M+': 'Add the value to memory', 'M-': 'Subtract the value from memory',
  MR: 'Insert the memory value', MC: 'Clear memory',
  'Interest Calculator': 'Open the interest calculator page', Calculate: 'Calculate simple and compound interest',
};

/** Hover hint describing what a button does. */
export function tooltipFor(label: string): string {
  return TOOLTIPS[label] ?? (/^\d$/.test(label) ? `Digit ${label}` : label);
}
