/** AST node types for the calculator language. */

export type BinaryOp = '+' | '-' | '*' | '/' | '%' | '^';

export interface NumberNode { type: 'number'; value: number }
export interface VariableNode { type: 'variable'; name: string }
export interface UnaryNode { type: 'neg'; operand: Expr }
export interface BinaryNode { type: 'binary'; op: BinaryOp; left: Expr; right: Expr }
export interface FactorialNode { type: 'factorial'; operand: Expr }
export interface CallNode { type: 'call'; name: string; args: Expr[] }

export type Expr = NumberNode | VariableNode | UnaryNode | BinaryNode | FactorialNode | CallNode;

export interface AssignNode { type: 'assign'; name: string; value: Expr }

export type Statement = Expr | AssignNode;

export interface ProgramNode { type: 'program'; statements: Statement[] }

/** Result of parse(): never throws. `pos` is the 0-based character offset of the error. */
export type ParseResult =
  | { ok: true; ast: ProgramNode }
  | { ok: false; error: string; pos: number };
