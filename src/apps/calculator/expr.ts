/** Small recursive-descent evaluator: + - * / ^ % ( ) and unary minus. No eval(). */
export function evalExpr(src: string): number {
  const s = src.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
  let i = 0;
  const peek = () => s[i];
  function num(): number {
    const m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i));
    if (!m) throw new Error('syntax');
    i += m[0].length;
    return parseFloat(m[0]);
  }
  function atom(): number {
    if (peek() === '(') {
      i++;
      const v = expr();
      if (peek() !== ')') throw new Error('syntax');
      i++;
      return post(v);
    }
    if (peek() === '-') { i++; return -atom(); }
    if (peek() === '+') { i++; return atom(); }
    return post(num());
  }
  function post(v: number): number {
    if (peek() === '%') { i++; return v / 100; }
    return v;
  }
  function pow(): number {
    const b = atom();
    if (peek() === '^') { i++; return Math.pow(b, pow()); }
    return b;
  }
  function term(): number {
    let v = pow();
    while (peek() === '*' || peek() === '/') {
      const op = s[i++];
      const r = pow();
      v = op === '*' ? v * r : v / r;
    }
    return v;
  }
  function expr(): number {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  if (!s) throw new Error('empty');
  const v = expr();
  if (i !== s.length || !Number.isFinite(v)) throw new Error('syntax');
  return Math.round(v * 1e10) / 1e10;
}
