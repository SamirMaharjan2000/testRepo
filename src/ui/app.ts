import { evaluate } from '../calc';
import { mountInterestPage } from './interest';
import { formatNumber } from '../calc/format';
import { createState, type Storage, type State } from '../state/state';
import { backspaceAtCursor, insertAtCursor, memoryInsertText, tooltipFor } from './helpers';

export const INTEREST_HASH = '#/interest';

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

const SCI_KEYS: Key[] = [
  ...FUNCS.map((f) => k(f, f + '(')),
  k('pi'), k('e'), k('ans'), k(';'), k('='), k('!'), k('^'), k(','),
];

const KEYS: Key[] = [
  { label: 'C', action: 'clear', cls: 'danger' },
  k('('), k(')'), { label: '⌫', action: 'backspace', cls: 'danger' },
  k('7'), k('8'), k('9'), k('/', '/'),
  k('4'), k('5'), k('6'), k('*', '*'),
  k('1'), k('2'), k('3'), k('-'),
  k('0'), k('.'), k('%'), k('+'),
  { label: '=Enter', action: 'eval', cls: 'accent' },
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function mountApp(root: HTMLElement, state: State = createState(safeStorage())): void {
  const route = () => {
    if (window.location.hash === INTEREST_HASH) {
      mountInterestPage(root, () => {
        window.location.hash = '';
      });
    } else {
      mountCalculator(root, state);
    }
  };
  window.addEventListener('hashchange', route);
  route();
}

function mountCalculator(root: HTMLElement, state: State): void {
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
    display.classList.remove('error', 'multiline');
  };
  const showError = (msg: string) => {
    display.textContent = msg;
    display.classList.remove('multiline');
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

  // Interest lives on its own page; this button sits outside the calculator card.
  const interestBtn = el('button', 'interest-link', 'Interest Calculator');
  interestBtn.type = 'button';
  interestBtn.title = tooltipFor('Interest Calculator');
  interestBtn.addEventListener('click', () => {
    window.location.hash = INTEREST_HASH;
  });

  // Standard / Scientific mode switch.
  const modeSwitch = el('button', 'mode-switch');
  modeSwitch.type = 'button';
  modeSwitch.setAttribute('role', 'switch');
  modeSwitch.title = 'Switch between standard and scientific calculator';
  const sciPad = el('div', 'keypad sci-keypad');
  for (const key of SCI_KEYS) {
    const b = el('button', 'key', key.label);
    b.type = 'button';
    b.title = tooltipFor(key.label);
    b.addEventListener('click', () => insert(key.insert ?? key.label));
    sciPad.appendChild(b);
  }
  let scientific = false;
  const renderMode = () => {
    modeSwitch.textContent = scientific ? 'Scientific' : 'Standard';
    modeSwitch.setAttribute('aria-checked', String(scientific));
    sciPad.hidden = !scientific;
    memRow.hidden = !scientific;
  };
  modeSwitch.addEventListener('click', () => {
    scientific = !scientific;
    renderMode();
  });

  const calc = el('div', 'calculator');
  calc.append(modeSwitch, display, input, memRow, sciPad, pad);
  const hist = el('section', 'history-panel');
  hist.append(histTitle, histList);
  root.append(calc, interestBtn, hist);
  renderMode();
  renderToggle();
  renderHistory();
}
