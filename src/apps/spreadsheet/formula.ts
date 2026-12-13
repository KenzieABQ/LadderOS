/**
 * Gridcalc formula engine. Pure and small: cell references (A1), ranges (A1:B4),
 * + - * / ^ %, comparisons (= <> < > <= >=), "text", and the functions
 * SUM AVERAGE MIN MAX COUNT ROUND ABS IF. No eval().
 */
export type Cells = Record<string, string>;
export type Value = number | string;
export interface Result { v: Value | null; err?: string }

export const COLS = 26;
export const ROWS = 60;

export const colName = (i: number) => String.fromCharCode(65 + i);
export const colIndex = (c: string) => c.toUpperCase().charCodeAt(0) - 65;
export function parseRef(ref: string): { c: number; r: number } | null {
  const m = /^([A-Z])([0-9]{1,3})$/.exec(ref.toUpperCase());
  if (!m) return null;
  const c = colIndex(m[1]);
  const r = Number(m[2]) - 1;
  if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
  return { c, r };
}
export const refOf = (c: number, r: number) => `${colName(c)}${r + 1}`;

class FormulaError extends Error {}

function literal(raw: string): Value | null {
  const t = raw.trim();
  if (!t) return null;
  const n = t.replace(/^\$/, '').replace(/,/g, '');
  if (/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?%?$/i.test(n)) return n.endsWith('%') ? parseFloat(n) / 100 : parseFloat(n);
  return t;
}

function num(v: Value | null | (Value | null)[]): number {
  if (Array.isArray(v)) throw new FormulaError('#VALUE');
  if (v === null || v === '') return 0;
  if (typeof v === 'number') return v;
  throw new FormulaError('#VALUE');
}

type Arg = Value | null | (Value | null)[];

const FUNCS: Record<string, (args: Arg[]) => Value> = {
  SUM: (a) => nums(a).reduce((t, x) => t + x, 0),
  AVERAGE: (a) => { const n = nums(a); if (!n.length) throw new FormulaError('#DIV/0'); return n.reduce((t, x) => t + x, 0) / n.length; },
  MIN: (a) => { const n = nums(a); return n.length ? Math.min(...n) : 0; },
  MAX: (a) => { const n = nums(a); return n.length ? Math.max(...n) : 0; },
  COUNT: (a) => nums(a).length,
  ROUND: (a) => { const p = Math.pow(10, a.length > 1 ? num(a[1]) : 0); return Math.round(num(a[0]) * p) / p; },
  ABS: (a) => Math.abs(num(a[0])),
  IF: (a) => { if (a.length < 2) throw new FormulaError('#ARGS'); const c = a[0]; const yes = typeof c === 'string' ? c.length > 0 : num(c) !== 0; const out = yes ? a[1] : a[2] ?? 0; if (Array.isArray(out)) throw new FormulaError('#VALUE'); return out ?? 0; },
};
FUNCS.AVG = FUNCS.AVERAGE;

/** Numbers among the arguments; ranges skip blanks and text like other spreadsheets. */
function nums(args: Arg[]): number[] {
  const out: number[] = [];
  for (const a of args) {
    if (Array.isArray(a)) { for (const x of a) if (typeof x === 'number') out.push(x); }
    else if (a !== null) out.push(num(a));
  }
  return out;
}

export function evaluateSheet(cells: Cells): Record<string, Result> {
  const memo: Record<string, Result> = {};
  const visiting = new Set<string>();

  function cellValue(ref: string): Value | null {
    const r = evalCell(ref);
    if (r.err) throw new FormulaError(r.err);
    return r.v;
  }

  function evalCell(ref: string): Result {
    if (memo[ref]) return memo[ref];
    const raw = cells[ref] ?? '';
    if (!raw.startsWith('=')) return (memo[ref] = { v: literal(raw) });
    if (visiting.has(ref)) return { v: null, err: '#CYCLE' };
    visiting.add(ref);
    let res: Result;
    try {
      const v = parseFormula(raw.slice(1));
      res = { v: typeof v === 'number' && !Number.isFinite(v) ? null : v, err: typeof v === 'number' && !Number.isFinite(v) ? '#DIV/0' : undefined };
    } catch (e) {
      res = { v: null, err: e instanceof FormulaError ? e.message : '#ERR' };
    }
    visiting.delete(ref);
    return (memo[ref] = res);
  }

  function parseFormula(src: string): Value {
    let i = 0;
    const s = src;
    const ws = () => { while (s[i] === ' ') i++; };
    const peek = (n = 1) => { ws(); return s.slice(i, i + n); };
    const expect = (c: string) => { if (peek(c.length) !== c) throw new FormulaError('#ERR'); i += c.length; };

    function comparison(): Value {
      const a = additive();
      for (const op of ['<=', '>=', '<>', '<', '>', '=']) {
        if (peek(op.length) === op) {
          i += op.length;
          const b = additive();
          const [x, y] = typeof a === 'string' || typeof b === 'string' ? [String(a), String(b)] : [a, b];
          const r = op === '<=' ? x <= y : op === '>=' ? x >= y : op === '<>' ? x !== y : op === '<' ? x < y : op === '>' ? x > y : x === y;
          return r ? 1 : 0;
        }
      }
      return a;
    }
    function additive(): Value {
      let v = term();
      for (;;) {
        const c = peek();
        if (c === '+' || c === '-') { i++; const r = term(); v = c === '+' ? num(v) + num(r) : num(v) - num(r); } else return v;
      }
    }
    function term(): Value {
      let v = power();
      for (;;) {
        const c = peek();
        if (c === '*' || c === '/') {
          i++;
          const r = power();
          if (c === '/' && num(r) === 0) throw new FormulaError('#DIV/0');
          v = c === '*' ? num(v) * num(r) : num(v) / num(r);
        } else return v;
      }
    }
    function power(): Value {
      const b = unary();
      if (peek() === '^') { i++; return Math.pow(num(b), num(power())); }
      return b;
    }
    function unary(): Value {
      const c = peek();
      if (c === '-') { i++; return -num(unary()); }
      if (c === '+') { i++; return num(unary()); }
      const v = atom();
      if (peek() === '%') { i++; return num(v) / 100; }
      return v;
    }
    function atom(): Value {
      ws();
      if (s[i] === '(') { i++; const v = comparison(); expect(')'); return v; }
      if (s[i] === '"') {
        const end = s.indexOf('"', i + 1);
        if (end < 0) throw new FormulaError('#ERR');
        const v = s.slice(i + 1, end);
        i = end + 1;
        return v;
      }
      const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
      if (m) { i += m[0].length; return parseFloat(m[0]); }
      const w = /^[A-Za-z]+[0-9]*/.exec(s.slice(i));
      if (!w) throw new FormulaError('#ERR');
      const word = w[0].toUpperCase();
      i += w[0].length;
      if (peek() === '(') {
        const f = FUNCS[word];
        if (!f) throw new FormulaError('#NAME');
        i++;
        const args: Arg[] = [];
        if (peek() !== ')') {
          for (;;) {
            args.push(arg());
            if (peek() === ',') { i++; continue; }
            break;
          }
        }
        expect(')');
        return f(args);
      }
      if (!parseRef(word)) throw new FormulaError('#NAME');
      if (peek() === ':') throw new FormulaError('#VALUE'); // a range outside a function
      const v = cellValue(word);
      return v ?? 0;
    }
    function arg(): Arg {
      ws();
      const m = /^([A-Za-z][0-9]{1,3})\s*:\s*([A-Za-z][0-9]{1,3})/.exec(s.slice(i));
      if (m) {
        i += m[0].length;
        const a = parseRef(m[1]);
        const b = parseRef(m[2]);
        if (!a || !b) throw new FormulaError('#REF');
        const out: (Value | null)[] = [];
        for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) out.push(cellValue(refOf(c, r)));
        return out;
      }
      return comparison();
    }

    const v = comparison();
    ws();
    if (i !== s.length) throw new FormulaError('#ERR');
    return v;
  }

  const out: Record<string, Result> = {};
  for (const ref of Object.keys(cells)) out[ref] = evalCell(ref);
  return out;
}

export function display(r: Result | undefined): string {
  if (!r) return '';
  if (r.err) return r.err;
  if (r.v === null) return '';
  if (typeof r.v === 'string') return r.v;
  if (Math.abs(r.v) >= 1e12) return r.v.toExponential(3);
  return Number.isInteger(r.v) ? r.v.toLocaleString('en-US') : r.v.toLocaleString('en-US', { maximumFractionDigits: 2 });
}
