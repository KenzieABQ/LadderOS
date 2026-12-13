import { useState } from 'react';
import { evalExpr } from './expr';
import { sfx } from '../../os/sound';

const KEYS = [
  ['C', '(', ')', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['%', '0', '.', '='],
];

export function CalculatorApp() {
  const [expr, setExpr] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [tape, setTape] = useState<string[]>([]);

  const press = (k: string) => {
    sfx('click');
    if (k === 'C') { setExpr(''); setResult(null); return; }
    if (k === '⌫') { setExpr((e) => e.slice(0, -1)); return; }
    if (k === '=') {
      try {
        const v = evalExpr(expr);
        const str = Number.isInteger(v) ? v.toLocaleString('en-US', { useGrouping: false }) : String(v);
        setTape((t) => [`${expr} = ${str}`, ...t].slice(0, 30));
        setResult(str);
        setExpr(str);
      } catch {
        setResult('Error');
      }
      return;
    }
    setResult(null);
    setExpr((e) => e + k);
  };

  return (
    <div
      className="flex h-full flex-col bg-base p-3 outline-none"
      tabIndex={0}
      onKeyDown={(e) => {
        const map: Record<string, string> = { '*': '×', '/': '÷', '-': '−', Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C', Delete: 'C' };
        const k = map[e.key] ?? e.key;
        if (/^[0-9.+()%^]$/.test(k) || ['×', '÷', '−', '=', '⌫', 'C'].includes(k)) { e.preventDefault(); press(k); }
      }}
    >
      <div className="mb-3 flex min-h-[96px] flex-col items-end justify-end rounded-xl bg-surface px-3 py-2">
        <div className="max-h-12 w-full overflow-y-auto text-right text-[11px] text-muted">{tape.slice(0, 3).map((t, i) => <div key={i} className="selectable">{t}</div>)}</div>
        <div className="selectable w-full truncate text-right font-mono text-[15px] text-muted">{expr || '0'}</div>
        <div className="selectable w-full truncate text-right text-[30px] font-light tnum">{result ?? (expr ? safePreview(expr) : '0')}</div>
      </div>
      <div className="grid flex-1 grid-cols-4 gap-1.5">
        {KEYS.flat().map((k) => (
          <button
            key={k}
            onClick={() => press(k)}
            className={`rounded-xl text-[17px] font-medium transition active:scale-95 ${k === '=' ? 'bg-accent text-accentfg' : /[÷×−+]/.test(k) ? 'bg-accentsoft text-accent' : k === 'C' ? 'bg-surface2 text-[#ef5a5a]' : 'bg-surface hover:bg-surface2'}`}
          >
            {k}
          </button>
        ))}
      </div>
      <button className="btn btn-ghost btn-sm mt-1.5" onClick={() => press('⌫')}>⌫ Backspace</button>
    </div>
  );
}

function safePreview(e: string) {
  try { return String(evalExpr(e)); } catch { return ''; }
}
