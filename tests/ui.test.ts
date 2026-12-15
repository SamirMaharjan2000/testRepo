import { describe, it, expect } from 'vitest';
import src from '../src/ui/app.ts?raw';
import { insertAtCursor, backspaceAtCursor, memoryInsertText, tooltipFor } from '../src/ui/helpers';

describe('ui helpers', () => {
  it('inserts at cursor', () => {
    expect(insertAtCursor('2+3', 2, 2, 'sin(')).toEqual({ text: '2+sin(3', cursor: 6 });
  });
  it('replaces selection', () => {
    expect(insertAtCursor('abcd', 1, 3, 'X')).toEqual({ text: 'aXd', cursor: 2 });
  });
  it('clamps out-of-range positions', () => {
    expect(insertAtCursor('ab', 9, 20, 'c')).toEqual({ text: 'abc', cursor: 3 });
  });
  it('backspace deletes before cursor or selection', () => {
    expect(backspaceAtCursor('abc', 2, 2)).toEqual({ text: 'ac', cursor: 1 });
    expect(backspaceAtCursor('abc', 0, 0)).toEqual({ text: 'abc', cursor: 0 });
    expect(backspaceAtCursor('abcd', 1, 3)).toEqual({ text: 'ad', cursor: 1 });
  });
  it('parenthesises negative memory', () => {
    expect(memoryInsertText(-2)).toBe('(-2)');
    expect(memoryInsertText(3)).toBe('3');
  });
});

describe('focus behaviour', () => {
  it('never focuses the input in a way that scrolls the page', () => {
    const calls = src.match(/input\.focus\([^)]*\)/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) expect(c).toContain('preventScroll: true');
  });
});

describe('tooltips', () => {
  it('describes buttons', () => {
    expect(tooltipFor('sqrt')).toBe('Square root');
    expect(tooltipFor('7')).toBe('Digit 7');
    expect(tooltipFor('MC')).toBe('Clear memory');
  });
  it('sets a title on every button', () => {
    expect((src.match(/\.title = /g) ?? []).length).toBeGreaterThanOrEqual(6);
  });
});

describe('output screen', () => {
  it('shows interest results on the interest page, not the calculator display', () => {
    expect(src).not.toContain('calculateInterest');
    expect(src).toContain('mountInterestPage');
    expect(src).toContain('INTEREST_HASH');
  });
});
