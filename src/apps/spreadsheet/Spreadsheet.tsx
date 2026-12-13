import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { FilePlus2, FolderOpen, Save, Wallet, Landmark, Sigma } from 'lucide-react';
import { useGame } from '../../store/game';
import type { Win } from '../../store/os';
import type { GameState } from '../../engine/types';
import { ok, fail } from '../../engine/types';
import { addFile, writeFile } from '../../engine/files';
import { weeklyCosts } from '../../engine/living';
import { withholding } from '../../engine/tax';
import { JOB_BY_ID } from '../../config/careers';
import { fmtDate } from '../../engine/calendar';
import { Dialog } from '../../ui/common';
import { sfx } from '../../os/sound';
import { COLS, ROWS, colName, refOf, parseRef, evaluateSheet, display, type Cells } from './formula';

interface Sel { c: number; r: number }

function budgetTemplate(g: GameState): Cells {
  const cells: Cells = { A1: 'Weekly budget', A3: 'Income', B3: 'Per week' };
  let row = 4;
  if (g.job) {
    const t = JOB_BY_ID[g.job.titleId];
    const gross = g.job.pay * t.shiftsPerWeek;
    const w = withholding(gross);
    cells[`A${row}`] = `${t.title} (gross)`; cells[`B${row}`] = String(gross); row++;
    cells[`A${row}`] = 'Tax and social withheld'; cells[`B${row}`] = String(-(w.income + w.social).toFixed(2)); row++;
  } else {
    cells[`A${row}`] = 'Gigs (estimate)'; cells[`B${row}`] = '150'; row++;
  }
  const incomeEnd = row - 1;
  cells[`A${row}`] = 'Total income'; cells[`B${row}`] = `=SUM(B4:B${incomeEnd})`;
  const incomeRow = row;
  row += 2;
  cells[`A${row}`] = 'Costs'; row++;
  const costStart = row;
  for (const c of weeklyCosts(g)) { cells[`A${row}`] = c.label; cells[`B${row}`] = String(c.amount); row++; }
  cells[`A${row}`] = 'Total costs'; cells[`B${row}`] = `=SUM(B${costStart}:B${row - 1})`;
  const costRow = row;
  row += 2;
  cells[`A${row}`] = 'Left over each week'; cells[`B${row}`] = `=B${incomeRow}-B${costRow}`;
  cells[`A${row + 1}`] = 'Savings rate'; cells[`B${row + 1}`] = `=IF(B${incomeRow}>0, ROUND(B${row}/B${incomeRow}*100, 1), 0)`; cells[`C${row + 1}`] = '%';
  return cells;
}

function statementTemplate(g: GameState): Cells {
  const cells: Cells = { A1: 'Date', B1: 'Description', C1: 'Category', D1: 'Amount' };
  const tx = g.transactions.slice(-(ROWS - 6));
  tx.forEach((t, i) => {
    const r = i + 2;
    cells[`A${r}`] = fmtDate(t.day);
    cells[`B${r}`] = t.desc;
    cells[`C${r}`] = t.category;
    cells[`D${r}`] = String(t.amount);
  });
  const end = tx.length + 1;
  cells[`C${end + 2}`] = 'Money in'; cells[`D${end + 2}`] = `=SUM(D2:D${end})-D${end + 3}`;
  cells[`C${end + 3}`] = 'Money out'; cells[`D${end + 3}`] = tx.reduce((a, t) => a + Math.min(0, t.amount), 0).toFixed(2);
  cells[`C${end + 4}`] = 'Net'; cells[`D${end + 4}`] = `=SUM(D2:D${end})`;
  return cells;
}

export function SpreadsheetApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const sheets = g.files.filter((f) => f.kind === 'sheet' && f.parent !== 'trash');
  const initial = win.arg ? g.files.find((f) => f.id === win.arg && f.kind === 'sheet') : undefined;
  const [fileId, setFileId] = useState<string | null>(initial?.id ?? null);
  const [name, setName] = useState(initial?.name ?? 'Untitled.grid');
  const [cells, setCells] = useState<Cells>(() => (initial?.content ? JSON.parse(initial.content).cells ?? {} : {}));
  const [dirty, setDirty] = useState(false);
  const [sel, setSel] = useState<Sel>({ c: 0, r: 0 });
  const [anchor, setAnchor] = useState<Sel | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | 'open' | 'saveas'>(null);
  const [saveName, setSaveName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => evaluateSheet(cells), [cells]);
  const selRef = refOf(sel.c, sel.r);

  useEffect(() => { if (editing !== null) editRef.current?.focus(); }, [editing !== null]); // eslint-disable-line react-hooks/exhaustive-deps

  const setCell = (ref: string, v: string) => {
    setCells((cs) => { const n = { ...cs }; if (v === '') delete n[ref]; else n[ref] = v; return n; });
    setDirty(true);
  };
  const commit = (move: Sel | null) => {
    if (editing !== null) setCell(selRef, editing);
    setEditing(null);
    if (move) setSel(move);
    gridRef.current?.focus();
  };
  const clamp = (c: number, r: number): Sel => ({ c: Math.max(0, Math.min(COLS - 1, c)), r: Math.max(0, Math.min(ROWS - 1, r)) });

  const range = anchor ? { c1: Math.min(anchor.c, sel.c), c2: Math.max(anchor.c, sel.c), r1: Math.min(anchor.r, sel.r), r2: Math.max(anchor.r, sel.r) } : { c1: sel.c, c2: sel.c, r1: sel.r, r2: sel.r };
  const inRange = (c: number, r: number) => c >= range.c1 && c <= range.c2 && r >= range.r1 && r <= range.r2;
  const rangeNums: number[] = [];
  for (let r = range.r1; r <= range.r2; r++) for (let c = range.c1; c <= range.c2; c++) { const v = results[refOf(c, r)]?.v; if (typeof v === 'number') rangeNums.push(v); }

  const onKey = (e: KeyboardEvent) => {
    if (editing !== null) return;
    const moves: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], Tab: [1, 0] };
    if (moves[e.key]) {
      e.preventDefault();
      const [dc, dr] = moves[e.key];
      if (e.shiftKey && e.key !== 'Tab') { if (!anchor) setAnchor(sel); } else setAnchor(null);
      setSel(clamp(sel.c + dc, sel.r + dr));
    } else if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); setEditing(cells[selRef] ?? ''); }
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      setCells((cs) => { const n = { ...cs }; for (let r = range.r1; r <= range.r2; r++) for (let c = range.c1; c <= range.c2; c++) delete n[refOf(c, r)]; return n; });
      setDirty(true);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setAnchor(null); setEditing(e.key); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  };

  const save = (asName?: string) => {
    const content = JSON.stringify({ cells });
    if (fileId && !asName) {
      act((s) => { writeFile(s, fileId, content); return ok('Saved'); }, { quiet: true });
      setDirty(false);
      setMsg(`Saved ${name}`);
      sfx('click');
      return;
    }
    const n = (asName ?? name).trim().replace(/\.grid$/i, '') + '.grid';
    const r = act((s) => { if (n.length < 6) return fail('Name the file.'); const f = addFile(s, n, 'documents', 'sheet', content); return ok('Saved', { id: f.id, name: f.name }); }, { quiet: true });
    if (r.ok) { setFileId(String(r.data!.id)); setName(String(r.data!.name)); setDirty(false); setMsg(`Saved to Documents as ${String(r.data!.name)}`); sfx('click'); setDialog(null); }
    else setMsg(r.message);
  };

  const load = (cs: Cells, id: string | null, n: string) => { setCells(cs); setFileId(id); setName(n); setDirty(id === null && Object.keys(cs).length > 0); setSel({ c: 0, r: 0 }); setAnchor(null); setEditing(null); setDialog(null); setMsg(null); };
  const W = 104;
  // auto-fit: each column grows to its longest value, within limits
  const colW = useMemo(() => {
    const w = Array.from({ length: COLS }, () => W);
    for (const [ref, res] of Object.entries(results)) {
      const p = parseRef(ref);
      if (!p) continue;
      const len = String(display(res)).length;
      w[p.c] = Math.max(w[p.c], Math.min(240, Math.round(len * 7.1 + 16)));
    }
    return w;
  }, [results]);

  return (
    <div className="flex h-full flex-col bg-base text-fg">
      <div className="flex items-center gap-1 border-b border-line px-2 py-1.5">
        <button className="btn btn-ghost btn-sm" onClick={() => load({}, null, 'Untitled.grid')}><FilePlus2 size={14} /> New</button>
        <button className="btn btn-ghost btn-sm" onClick={() => setDialog('open')}><FolderOpen size={14} /> Open</button>
        <button className="btn btn-ghost btn-sm" onClick={() => (fileId ? save() : (setSaveName(name.replace(/\.grid$/, '')), setDialog('saveas')))}><Save size={14} /> Save</button>
        <button className="btn btn-ghost btn-sm" onClick={() => { setSaveName(name.replace(/\.grid$/, '') + ' copy'); setDialog('saveas'); }}>Save as…</button>
        <div className="mx-2 h-5 w-px bg-line" />
        <button className="btn btn-ghost btn-sm" onClick={() => load(budgetTemplate(g), null, 'Weekly budget.grid')}><Wallet size={14} /> Budget from my finances</button>
        <button className="btn btn-ghost btn-sm" onClick={() => load(statementTemplate(g), null, 'Bank statement.grid')}><Landmark size={14} /> Import bank statement</button>
        <div className="ml-auto truncate text-[12.5px] text-muted">{name}{dirty ? ' •' : ''}</div>
      </div>
      <div className="flex items-center gap-2 border-b border-line px-2 py-1">
        <div className="w-14 rounded bg-surface px-2 py-1 text-center text-[12px] font-semibold tnum">{selRef}</div>
        <Sigma size={14} className="text-muted" />
        <input aria-label="Formula bar" className="input h-7 flex-1 font-mono text-[12.5px]" value={editing ?? cells[selRef] ?? ''} onFocus={() => editing === null && setEditing(cells[selRef] ?? '')} onChange={(e) => setEditing(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commit(clamp(sel.c, sel.r + 1)); if (e.key === 'Escape') { setEditing(null); gridRef.current?.focus(); } }} placeholder="Type a number, text, or a formula like =SUM(B2:B9)" />
      </div>
      <div ref={gridRef} tabIndex={0} onKeyDown={onKey} className="min-h-0 flex-1 overflow-auto outline-none" aria-label="Spreadsheet grid">
        <table className="border-collapse text-[12.5px]" style={{ tableLayout: 'fixed' }}>
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-20 w-10 border border-line bg-surface" />
              {Array.from({ length: COLS }, (_, c) => <th key={c} className={`sticky top-0 z-10 border border-line bg-surface font-medium ${c >= range.c1 && c <= range.c2 ? 'text-accent' : 'text-muted'}`} style={{ width: colW[c], minWidth: colW[c] }}>{colName(c)}</th>)}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: ROWS }, (_, r) => (
              <tr key={r} style={{ height: 24 }}>
                <td className={`sticky left-0 z-10 border border-line bg-surface text-center text-[11px] ${r >= range.r1 && r <= range.r2 ? 'text-accent' : 'text-muted'}`}>{r + 1}</td>
                {Array.from({ length: COLS }, (_, c) => {
                  const ref = refOf(c, r);
                  const isSel = sel.c === c && sel.r === r;
                  const res = results[ref];
                  const shown = display(res);
                  const numeric = typeof res?.v === 'number' || !!res?.err;
                  return (
                    <td key={c} className={`relative overflow-hidden whitespace-nowrap border border-line px-1.5 ${inRange(c, r) && !isSel ? 'bg-accentsoft' : ''} ${res?.err ? 'text-danger' : ''} ${numeric ? 'text-right tnum' : ''}`} style={{ maxWidth: colW[c], outline: isSel ? '2px solid var(--accent)' : undefined, outlineOffset: -2 }}
                      onMouseDown={(e) => { if (editing !== null) commit(null); if (e.shiftKey) { if (!anchor) setAnchor(sel); } else setAnchor(null); setSel({ c, r }); }}
                      onDoubleClick={() => setEditing(cells[ref] ?? '')}>
                      {isSel && editing !== null ? (
                        <input ref={editRef} aria-label={`Edit ${ref}`} className="absolute inset-0 w-full bg-base px-1.5 font-mono text-[12.5px] outline-none" value={editing} onChange={(e) => setEditing(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(clamp(c, r + 1)); } else if (e.key === 'Tab') { e.preventDefault(); commit(clamp(c + 1, r)); } else if (e.key === 'Escape') { setEditing(null); gridRef.current?.focus(); } }}
                          onBlur={() => commit(null)} />
                      ) : shown}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center gap-4 border-t border-line px-3 py-1 text-[11.5px] text-muted">
        <span>{msg ?? 'Enter edits a cell. Shift+arrows select a range. Ctrl+S saves.'}</span>
        {rangeNums.length > 0 && <span className="ml-auto tnum">Sum {display({ v: rangeNums.reduce((a, b) => a + b, 0) })} · Average {display({ v: rangeNums.reduce((a, b) => a + b, 0) / rangeNums.length })} · Count {rangeNums.length}</span>}
      </div>
      {dialog === 'open' && (
        <Dialog title="Open a spreadsheet" onClose={() => setDialog(null)}>
          {sheets.length === 0 ? <div className="text-[13px] text-muted">No spreadsheets saved yet. They are saved to Documents.</div> : (
            <div className="max-h-[300px] space-y-1 overflow-auto">
              {sheets.map((f) => <button key={f.id} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] hover:bg-surface" onClick={() => load(JSON.parse(f.content ?? '{}').cells ?? {}, f.id, f.name)}><span>{f.name}</span><span className="text-[11.5px] text-muted">{fmtDate(f.created)}</span></button>)}
            </div>
          )}
        </Dialog>
      )}
      {dialog === 'saveas' && (
        <Dialog title="Save to Documents" onClose={() => setDialog(null)} footer={<><button className="btn" onClick={() => setDialog(null)}>Cancel</button><button className="btn btn-primary" onClick={() => save(saveName)}>Save</button></>}>
          <label className="text-[12px] text-muted" htmlFor="grid-name">File name</label>
          <div className="mt-1 flex items-center gap-1"><input id="grid-name" className="input flex-1" value={saveName} onChange={(e) => setSaveName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save(saveName)} autoFocus /><span className="text-[12.5px] text-muted">.grid</span></div>
        </Dialog>
      )}
    </div>
  );
}


