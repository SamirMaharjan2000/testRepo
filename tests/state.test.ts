import { describe, it, expect } from 'vitest';
import { createState, STORAGE_KEY } from '../src/state/state';

function fake(initial?: string) {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set(STORAGE_KEY, initial);
  return {
    m,
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

const fresh = (s: ReturnType<typeof createState>) => {
  expect(s.vars).toEqual({});
  expect(s.ans).toBe(0);
  expect(s.memory).toBe(0);
  expect(s.history).toEqual([]);
  expect(s.angle).toBe('rad');
};

describe('state', () => {
  it('round-trips', () => {
    const st = fake();
    const a = createState(st);
    a.vars.x = 5;
    a.ans = 2.5;
    a.angle = 'deg';
    a.memAdd(7);
    a.addHistory('1+1', 2);
    a.save();
    const b = createState(st);
    expect(b.vars).toEqual({ x: 5 });
    expect(b.ans).toBe(2.5);
    expect(b.memory).toBe(7);
    expect(b.angle).toBe('deg');
    expect(b.history).toEqual([{ expression: '1+1', result: 2 }]);
  });

  it('memory ops', () => {
    const s = createState(fake());
    expect(s.memory).toBe(0);
    s.memAdd(5);
    s.memAdd(3);
    s.memSub(2);
    expect(s.memRecall()).toBe(6);
    s.memClear();
    expect(s.memRecall()).toBe(0);
  });

  it('history append', () => {
    const s = createState(fake());
    s.addHistory('2*3', 6);
    s.addHistory('x=1', 1);
    expect(s.history.map((h) => h.expression)).toEqual(['2*3', 'x=1']);
  });

  it('corrupt json -> fresh', () => fresh(createState(fake('{nope'))));
  it('missing -> fresh', () => fresh(createState(fake())));

  it('wrong shape -> fresh', () => {
    const good = { vars: {}, ans: 0, memory: 0, history: [], angle: 'rad' };
    const bad = [
      'null', '[]', '5', '"x"',
      { ...good, vars: [] },
      { ...good, vars: { a: 'x' } },
      { ...good, ans: '1' },
      { ...good, ans: null },
      { ...good, memory: 'a' },
      { ...good, angle: 'grad' },
      { ...good, history: {} },
      { ...good, history: [{ expression: 1, result: 2 }] },
      { ...good, history: [{ expression: 'a' }] },
      { ...good, history: [null] },
      { vars: {}, ans: 0 },
    ];
    for (const b of bad) {
      fresh(createState(fake(typeof b === 'string' ? b : JSON.stringify(b))));
    }
  });

  it('throwing storage does not crash', () => {
    const boom = {
      getItem: () => { throw new Error('x'); },
      setItem: () => { throw new Error('y'); },
    };
    const s = createState(boom);
    fresh(s);
    expect(() => s.save()).not.toThrow();
  });
});
