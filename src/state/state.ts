export interface Storage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export interface HistoryEntry {
  expression: string;
  result: string | number;
}

export type Angle = 'rad' | 'deg';

export interface State {
  vars: Record<string, number>;
  ans: number;
  memory: number;
  history: HistoryEntry[];
  angle: Angle;
  save(): void;
  addHistory(expression: string, result: string | number): void;
  memAdd(n: number): void;
  memSub(n: number): void;
  memRecall(): number;
  memClear(): void;
}

export const STORAGE_KEY = 'scientific-calculator-state';

const isFiniteNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

function isPlainObject(x: unknown): x is Record<string, unknown> {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return false;
  const p = Object.getPrototypeOf(x);
  return p === Object.prototype || p === null;
}

interface Data {
  vars: Record<string, number>;
  ans: number;
  memory: number;
  history: HistoryEntry[];
  angle: Angle;
}

function validate(raw: unknown): Data | null {
  if (!isPlainObject(raw)) return null;
  const { vars, ans, memory, history, angle } = raw;
  if (!isPlainObject(vars)) return null;
  const outVars: Record<string, number> = Object.create(null);
  for (const k of Object.keys(vars)) {
    const v = vars[k];
    if (!isFiniteNum(v)) return null;
    outVars[k] = v;
  }
  if (!isFiniteNum(ans) || !isFiniteNum(memory)) return null;
  if (angle !== 'rad' && angle !== 'deg') return null;
  if (!Array.isArray(history)) return null;
  const outHist: HistoryEntry[] = [];
  for (const h of history) {
    if (!isPlainObject(h)) return null;
    if (typeof h.expression !== 'string') return null;
    if (typeof h.result !== 'string' && !isFiniteNum(h.result)) return null;
    outHist.push({ expression: h.expression, result: h.result });
  }
  return { vars: outVars, ans, memory, history: outHist, angle };
}

function load(storage: Storage): Data | null {
  try {
    const text = storage.getItem(STORAGE_KEY);
    if (text === null || text === undefined) return null;
    return validate(JSON.parse(text));
  } catch {
    return null;
  }
}

export function createState(storage: Storage): State {
  const loaded = load(storage);
  const state: State = {
    vars: loaded ? { ...loaded.vars } : {},
    ans: loaded?.ans ?? 0,
    memory: loaded?.memory ?? 0,
    history: loaded?.history ?? [],
    angle: loaded?.angle ?? 'rad',
    save() {
      try {
        storage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            vars: state.vars,
            ans: state.ans,
            memory: state.memory,
            history: state.history,
            angle: state.angle,
          }),
        );
      } catch {
        // ignore storage failures
      }
    },
    addHistory(expression, result) {
      state.history.push({ expression, result });
    },
    memAdd(n) {
      state.memory += n;
    },
    memSub(n) {
      state.memory -= n;
    },
    memRecall() {
      return state.memory;
    },
    memClear() {
      state.memory = 0;
    },
  };
  return state;
}
