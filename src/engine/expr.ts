/**
 * Tiny safe expression evaluator for content templates.
 * Supports numbers, variables, + - * / %, comparisons, && || !, parentheses,
 * and a few whitelisted functions. Booleans are 1/0. No eval, no property access.
 */
export type Vars = Record<string, number>;

const FUNCS: Record<string, (...args: number[]) => number> = {
  min: Math.min,
  max: Math.max,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
};

type Token =
  | { kind: "num"; value: number }
  | { kind: "id"; value: string }
  | { kind: "op"; value: string };

const OPERATORS = ["<=", ">=", "==", "!=", "&&", "||", "+", "-", "*", "/", "%", "<", ">", "!", "(", ")", ","];

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    const num = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i));
    if (num) { tokens.push({ kind: "num", value: Number(num[0]) }); i += num[0].length; continue; }
    const id = /^[A-Za-z_]\w*/.exec(src.slice(i));
    if (id) { tokens.push({ kind: "id", value: id[0] }); i += id[0].length; continue; }
    const op = OPERATORS.find((o) => src.startsWith(o, i));
    if (op) { tokens.push({ kind: "op", value: op }); i += op.length; continue; }
    throw new Error(`Unexpected "${ch}" in expression: ${src}`);
  }
  return tokens;
}

export function evaluate(src: string, vars: Vars): number {
  const tokens = tokenize(src);
  let pos = 0;

  const peek = () => tokens[pos];
  const opAt = (i: number): string | null => (tokens[i]?.kind === "op" ? (tokens[i].value as string) : null);
  const isOp = (v: string) => peek()?.kind === "op" && peek()!.value === v;
  const expect = (v: string) => {
    if (!isOp(v)) throw new Error(`Expected "${v}" in expression: ${src}`);
    pos++;
  };

  // Precedence climbing, lowest first.
  const levels: string[][] = [["||"], ["&&"], ["==", "!="], ["<", "<=", ">", ">="], ["+", "-"], ["*", "/", "%"]];

  function binary(level: number): number {
    if (level === levels.length) return unary();
    let left = binary(level + 1);
    for (let op = opAt(pos); op !== null && levels[level].includes(op); op = opAt(pos)) {
      pos++;
      const right = binary(level + 1);
      left = apply(op, left, right);
    }
    return left;
  }

  function unary(): number {
    if (isOp("-")) { pos++; return -unary(); }
    if (isOp("!")) { pos++; return unary() ? 0 : 1; }
    return primary();
  }

  function primary(): number {
    const tok = tokens[pos++];
    if (!tok) throw new Error(`Unexpected end of expression: ${src}`);
    if (tok.kind === "num") return tok.value;
    if (tok.kind === "op" && tok.value === "(") {
      const v = binary(0);
      expect(")");
      return v;
    }
    if (tok.kind === "id") {
      if (isOp("(")) {
        // hasOwn, not FUNCS[name]: plain lookup would reach Object.prototype (e.g. "constructor").
        const fn = Object.hasOwn(FUNCS, tok.value) ? FUNCS[tok.value] : undefined;
        if (!fn) throw new Error(`Unknown function "${tok.value}" in: ${src}`);
        pos++;
        const args: number[] = [];
        if (!isOp(")")) {
          args.push(binary(0));
          while (isOp(",")) { pos++; args.push(binary(0)); }
        }
        expect(")");
        return fn(...args);
      }
      if (!Object.hasOwn(vars, tok.value)) {
        throw new Error(`Unknown variable "${tok.value}" in: ${src}`);
      }
      return vars[tok.value];
    }
    throw new Error(`Unexpected "${tok.value}" in expression: ${src}`);
  }

  const result = binary(0);
  if (pos !== tokens.length) throw new Error(`Unexpected trailing input in: ${src}`);
  return result;
}

function apply(op: string, a: number, b: number): number {
  switch (op) {
    case "+": return a + b;
    case "-": return a - b;
    case "*": return a * b;
    case "/": return a / b;
    case "%": return a % b;
    case "<": return a < b ? 1 : 0;
    case "<=": return a <= b ? 1 : 0;
    case ">": return a > b ? 1 : 0;
    case ">=": return a >= b ? 1 : 0;
    case "==": return a === b ? 1 : 0;
    case "!=": return a !== b ? 1 : 0;
    case "&&": return a && b ? 1 : 0;
    case "||": return a || b ? 1 : 0;
  }
  throw new Error(`Unknown operator ${op}`);
}

/** Format a computed number for display: integers as-is, otherwise up to 4 decimals. */
export function formatNumber(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(4)));
}

/** Replace every {expr} in a text template with its evaluated, formatted value. */
export function interpolate(text: string, vars: Vars): string {
  return text.replace(/\{([^{}]+)\}/g, (_, expr: string) => formatNumber(evaluate(expr, vars)));
}
