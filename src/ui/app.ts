import { evaluate } from '../calc';
import { calculateInterest } from '../calc/interest';
import { formatNumber } from '../calc/format';
import { createState, type Storage, type State } from '../state/state';
import { backspaceAtCursor, insertAtCursor, memoryInsertText, tooltipFor } from './helpers';

function safeStorage(): Storage {
  const mem = new Map<string, string>();
  const fallback: Storage = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => void mem.set(k, v),
  };
  try {
    const ls = window.localStorage;
    return {
      getItem(k) {
        try { return ls.getItem(k); } catch { return null; }
      },
      setItem(k, v) {
        try { ls.setItem(k, v); } catch { /* ignore */ }
      },
    };
  } catch {
    return fallback;
  }
}

type Key = { label: string; insert?: string; action?: string; cls?: string };

const k = (label: string, insert = label): Key => ({ label, insert });
const FUNCS = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'log2', 'sqrt', 'cbrt', 'abs', 'exp', 'floor', 'ceil', 'round'];

const KEYS: Key[] = [
  ...FUNCS.map((f) => k(f, f + '(')),
  k('pi'), k('e'), k('ans'), k(';'), k('='), k('!'),
  k('('), k(')'), k('^'), k('%'),
  k('7'), k('8'), k('9'), k('/', '/'),
  k('4'), k('5'), k('6'), k('*', '*'),
  k('1'), k('2'), k('3'), k('-'),
  k('0'), k('.'), k('+'), k(','),
  { label: 'C', action: 'clear', cls: 'danger' },
  { label: '⌫', action: 'backspace', cls: 'danger' },
  { label: '=Enter', action: 'eval', cls: 'accent' },
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function mountApp(root: HTMLElement, state: State = createState(safeStorage())): void {
  root.textContent = '';
  const display = el('div', 'display', formatNumber(state.ans));
  display.setAttribute('aria-live', 'polite');
  const input = el('input', 'expression');
  input.type = 'text';
  input.placeholder = 'Enter expression';
  input.autocomplete = 'off';
  input.spellcheck = false;

  const toggle = el('button', 'toggle');
  const memRow = el('div', 'memory');
  const pad = el('div', 'keypad');
  const histTitle = el('h2', 'history-title', 'History');
  const histList = el('ul', 'history');

  const showResult = (n: number) => {
    display.textContent = formatNumber(n);
    display.classList.remove('error');
  };
  const showError = (msg: string) => {
    display.textContent = msg;
    display.classList.add('error');
  };
  const ctx = () => ({ vars: state.vars, ans: state.ans, angle: state.angle });

  const renderToggle = () => {
    toggle.textContent = state.angle === 'deg' ? 'Deg' : 'Rad';
    toggle.title = 'Toggle degrees/radians';
  };
  const renderHistory = () => {
    histList.textContent = '';
    for (let i = state.history.length - 1; i >= 0; i--) {
      const h = state.history[i];
      const li = el('li', 'history-item');
      const b = el('button', 'history-btn', `${h.expression} = ${h.result}`);
      b.type = 'button';
      b.title = 'Reuse this expression';
      b.addEventListener('click', () => {
        input.value = h.expression;
        input.focus({ preventScroll: true });
      });
      li.appendChild(b);
      histList.appendChild(li);
    }
  };

  const insert = (text: string) => {
    const r = insertAtCursor(input.value, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length, text);
    input.value = r.text;
    input.focus({ preventScroll: true });
    input.setSelectionRange(r.cursor, r.cursor);
  };
  const backspace = () => {
    const r = backspaceAtCursor(input.value, input.selectionStart ?? input.value.length, input.selectionEnd ?? input.value.length);
    input.value = r.text;
    input.focus({ preventScroll: true });
    input.setSelectionRange(r.cursor, r.cursor);
  };

  const submit = () => {
    const expr = input.value.trim();
    if (!expr) return;
    const res = evaluate(expr, ctx());
    if (!res.ok) return showError(res.error);
    state.vars = res.vars;
    state.ans = res.value;
    const text = formatNumber(res.value);
    state.addHistory(expr, text);
    state.save();
    showResult(res.value);
    renderHistory();
  };

  const memOp = (op: 'add' | 'sub') => {
    let n = state.ans;
    const expr = input.value.trim();
    if (expr) {
      const res = evaluate(expr, ctx());
      if (!res.ok) return showError(res.error);
      n = res.value;
    }
    if (op === 'add') state.memAdd(n); else state.memSub(n);
    state.save();
    display.classList.remove('error');
    display.textContent = `M = ${formatNumber(state.memory)}`;
  };

  const memButtons: [string, () => void][] = [
    ['M+', () => memOp('add')],
    ['M-', () => memOp('sub')],
    ['MR', () => insert(memoryInsertText(state.memRecall()))],
    ['MC', () => {
      state.memClear();
      state.save();
      display.classList.remove('error');
      display.textContent = 'M = 0';
    }],
  ];
  for (const [label, fn] of memButtons) {
    const b = el('button', 'key mem', label);
    b.type = 'button';
    b.title = tooltipFor(label);
    b.addEventListener('click', fn);
    memRow.appendChild(b);
  }

  toggle.type = 'button';
  toggle.classList.add('key');
  toggle.addEventListener('click', () => {
    state.angle = state.angle === 'deg' ? 'rad' : 'deg';
    state.save();
    renderToggle();
  });
  memRow.appendChild(toggle);

  for (const key of KEYS) {
    const b = el('button', 'key' + (key.cls ? ' ' + key.cls : ''), key.label);
    b.type = 'button';
    b.title = tooltipFor(key.label);
    b.addEventListener('click', () => {
      if (key.insert !== undefined) insert(key.insert);
      else if (key.action === 'clear') {
        input.value = '';
        display.classList.remove('error');
        input.focus({ preventScroll: true });
      } else if (key.action === 'backspace') backspace();
      else if (key.action === 'eval') submit();
    });
    pad.appendChild(b);
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  });

  // Interest: one button opens a panel that shows simple and compound interest together.
  const interestBtn = el('button', 'key interest-toggle', 'Interest');
  interestBtn.type = 'button';
  interestBtn.title = tooltipFor('Interest');
  const panel = el('div', 'interest-panel');
  panel.hidden = true;
  const fields: Record<string, HTMLInputElement> = {};
  for (const [name, label, def] of [
    ['principal', 'Principal', ''],
    ['rate', 'Rate (% per year)', ''],
    ['years', 'Years', ''],
    ['n', 'Compounds per year', '1'],
  ]) {
    const lab = el('label', undefined, label);
    const inp = el('input');
    inp.type = 'number';
    inp.step = 'any';
    inp.value = def;
    inp.name = name;
    lab.appendChild(inp);
    panel.appendChild(lab);
    fields[name] = inp;
  }
  const interestOut = el('div', 'interest-result');
  interestOut.setAttribute('aria-live', 'polite');
  const interestGo = el('button', 'key accent', 'Calculate');
  interestGo.type = 'button';
  interestGo.title = tooltipFor('Calculate');
  interestGo.addEventListener('click', () => {
    const num = (f: HTMLInputElement) => (f.value.trim() === '' ? NaN : Number(f.value));
    const r = calculateInterest({
      principal: num(fields.principal),
      ratePercent: num(fields.rate),
      years: num(fields.years),
      compoundsPerYear: num(fields.n),
    });
    if (!r.ok) {
      interestOut.textContent = r.error;
      return;
    }
    const v = r.value;
    interestOut.textContent =
      `Simple: ${formatNumber(v.simpleInterest)} (total ${formatNumber(v.simpleTotal)}) | ` +
      `Compound: ${formatNumber(v.compoundInterest)} (total ${formatNumber(v.compoundTotal)})`;
  });
  panel.append(interestGo, interestOut);
  interestBtn.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
  });
  memRow.appendChild(interestBtn);

  const calc = el('div', 'calculator');
  calc.append(display, input, memRow, panel, pad);
  const hist = el('section', 'history-panel');
  hist.append(histTitle, histList);
  root.append(calc, hist);
  renderToggle();
  renderHistory();
}
