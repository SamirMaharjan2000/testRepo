# Scientific calculator web page

## Goal

Build a lightweight scientific calculator as a static web page with no server. The user types an expression into a box or clicks an on-screen keypad and gets a result. Variables, `ans`, memory, history and the angle mode survive a reload. The parser and evaluator form a pure TypeScript module with no DOM access, and the UI is a thin layer over it.

The repository currently holds only a one-line README and an issue form, so this is a new build.

## Behaviour

### Input
- An expression box accepts typed text. An on-screen keypad inserts text into it. Enter evaluates the expression.
- The keypad also has the memory buttons `M+`, `M-`, `MR` and `MC` and a Deg/Rad toggle.

### Language
- `;` separates statements. The displayed result is the value of the last statement.
- Assignment: `x = 5` is allowed. Assigning to `pi`, `e`, `ans` or a function name is an error.
- Names are case-sensitive.
- Operators: `+ - * /`, `^`, `%` and postfix `n!`.
- Parentheses and decimal numbers are allowed. Unary minus is allowed.
- `%` is modulo, so `7 % 3 = 1`.
- Precedence, tightest first: `!`, then `^` (right-associative), then unary minus, then `* / %`, then `+ -`. So `-2^2 = -4` and `2^3^2 = 512`.
- Implicit multiplication is rejected with a clear error. `2pi` and `2(3)` are errors. `2*pi` works.
- Functions: `sin cos tan asin acos atan sinh cosh tanh ln log log2 sqrt cbrt abs exp floor ceil round`. `log` is base 10, and `ln` is the natural logarithm.
- Constants: `pi` and `e`.
- `ans` is the previous successful result.

### Angle mode
- The default is radians. A Deg/Rad toggle switches the mode.
- In degrees mode, `sin cos tan` take degrees, and `asin acos atan` return degrees. The hyperbolic functions are unaffected.

### Numbers and display
- Numbers are plain JS floats. Results are displayed to about 12 significant digits, so `0.1 + 0.2` shows `0.3`.
- Display choices not specified (my choice): trailing zeros are trimmed, and very large or very small values use exponent notation.

### State
- Variables, `ans`, memory, history and the angle mode are saved in `localStorage` and restored on load.
- The state logic is a small module that takes a storage object, so tests can pass a fake one.
- Corrupt or missing saved data falls back to a fresh state without crashing.
- Memory buttons (my choice): `M+` and `M-` add or subtract the current result, or the evaluated expression if the box has one, to memory. `MR` inserts the memory value. `MC` resets memory to 0.
- Memory starts at 0 (my choice).
- History (my choice): a list of expression and result entries. Only successful evaluations are added.

### Errors
The UI shows a clear message and never crashes for any of these:
- division by zero, including `% 0`
- domain errors such as `sqrt(-1)`, `log(0)` and `asin(2)`
- factorial of a negative or non-integer number
- undefined variables
- unknown functions
- malformed input, including empty operands, stray characters and unexpected tokens
- unbalanced parentheses
- implicit multiplication
- assignment to a constant, `ans` or a function name

A failed evaluation leaves variables, `ans`, memory and history unchanged. This includes a multi-statement expression where an earlier statement succeeded, so an assignment in it is rolled back (my reading of "unchanged").

Results that are not finite, such as overflow to infinity, are reported as errors (my choice).

## Contracts

These names are my choice. The behaviour is what was agreed.

- Evaluator: `evaluate(input: string, ctx: { vars: Record<string, number>; ans: number; angle: 'rad' | 'deg' }): { ok: true; value: number; vars: Record<string, number> } | { ok: false; error: string }`
  - It is pure. It does not mutate `ctx`, and the new variables come back in the result.
  - It must never throw.
- Parser: `parse(input: string)` returns an AST, or a typed error with a clear message.
- Formatter: `formatNumber(n: number): string` gives about 12 significant digits.
- State module: `createState(storage: { getItem(k: string): string | null; setItem(k: string, v: string): void })`
  - It exposes variables, `ans`, memory, history and the angle mode.
  - It exposes `save()`, and loading happens on creation.
  - It exposes memory operations `memAdd`, `memSub`, `memRecall` and `memClear`.
  - It falls back to a fresh state on corrupt or missing data.
- UI: a display, an expression box, a keypad, a memory row, a Deg/Rad toggle and a history list. It calls only the modules above.

## Tests

`vitest` unit tests only.

- **Parser and precedence:**
  - `2+3*4 = 14`
  - `(2+3)*4 = 20`
  - `-2^2 = -4`
  - `2^3^2 = 512`
  - `3!^2 = 36`
  - `7 % 3 = 1`
  - `1;2;3` gives `3`
- **Evaluator:**
  - `x = 5; 2*x` gives `10`
  - assignments persist in the returned variables
  - `ans` is used
  - each function gives a known value, for example `sqrt(16) = 4`, `log(1000) = 3`, `log2(8) = 3`, `cbrt(27) = 3`, `ln(e) = 1` and `round(2.5)`
  - the constants `pi` and `e` work
- **Formatting:**
  - `0.1 + 0.2` shows `0.3`
  - large values, small values and negative values format sensibly
  - integers show without a decimal point
- **Angle mode:**
  - `sin(pi/2) = 1` in radians
  - `sin(90) = 1` in degrees
  - `asin(1) = 90` in degrees
  - the toggle changes the results
- **Errors:** one test for each error case listed above, checking `ok: false` and a non-empty message.
  - An evaluation that fails leaves the context unchanged.
  - A multi-statement failure rolls back earlier assignments.
- **State module with a fake storage:**
  - save and load round-trip
  - memory operations
  - history append
  - corrupt JSON falls back to a fresh state
  - missing data falls back to a fresh state
  - wrong-shaped data falls back to a fresh state
- No end-to-end browser tests.

## Out of scope

- Graphing
- Unit conversion
- Complex numbers
- Implicit multiplication
- Postfix percent
- Arbitrary precision and decimal libraries
- End-to-end browser tests
- A UI framework

## Tech stack

- Vite, vanilla TypeScript and `vitest`.
- Only dev tooling as dependencies. There is no UI framework, no decimal library and no Playwright.
- A static site with no server.
- The package manager is not specified (my choice: npm).
