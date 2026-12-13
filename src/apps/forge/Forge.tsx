import { useMemo, useRef, useState, type ReactNode } from 'react';
import { FileCode2, FilePlus2, Save, Hammer, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS, type Win } from '../../store/os';
import { computerTier } from '../../engine/jobs';
import type { GameState } from '../../engine/types';
import { ok, fail } from '../../engine/types';
import { addFile, makeFolder, writeFile } from '../../engine/files';
import { workOnProject, PROJECT_SESSIONS } from '../../engine/work';
import { ENERGY } from '../../config/economy';
import { Dialog, Progress } from '../../ui/common';
import { sfx } from '../../os/sound';
import { lint } from './lint';

const EXT = /\.(js|ts|py|html|css|md|json|sql|sh)$/i;
/** A build session needs this many new lines of your own code since the last one. */
export const LINES_FOR_SESSION = 12;

const KEYWORDS = /\b(function|return|const|let|var|if|else|for|while|import|from|export|class|def|async|await|new|true|false|null|None|True|False|in|of|SELECT|FROM|WHERE|print)\b/g;

function highlight(code: string): ReactNode[] {
  return code.split('\n').map((line, i) => {
    const parts: ReactNode[] = [];
    const re = /(\/\/.*$|#.*$)|("[^"]*"|'[^']*'|`[^`]*`)|(\b\d+(\.\d+)?\b)|(\b[A-Za-z_]\w*\b)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      if (m.index > last) parts.push(line.slice(last, m.index));
      const t = m[0];
      if (m[1]) parts.push(<span key={m.index} className="text-[#6a9955]">{t}</span>);
      else if (m[2]) parts.push(<span key={m.index} className="text-[#ce9178]">{t}</span>);
      else if (m[3]) parts.push(<span key={m.index} className="text-[#b5cea8]">{t}</span>);
      else if (KEYWORDS.test(t)) { KEYWORDS.lastIndex = 0; parts.push(<span key={m.index} className="text-[#569cd6]">{t}</span>); }
      else parts.push(t);
      KEYWORDS.lastIndex = 0;
      last = m.index + t.length;
    }
    if (last < line.length) parts.push(line.slice(last));
    return <div key={i}>{parts.length ? parts : ' '}</div>;
  });
}

function codeFolder(g: GameState) {
  return g.files.find((f) => f.kind === 'folder' && f.name === 'Code' && f.parent === 'documents');
}

export function ForgeApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const tier = computerTier(g);
  const folder = codeFolder(g);
  const files = g.files.filter((f) => f.parent !== 'trash' && f.kind === 'text' && EXT.test(f.name) && (f.parent === folder?.id || f.parent === 'documents'));
  const first = win.arg ? files.find((f) => f.id === win.arg) : files[0];
  const [openIds, setOpenIds] = useState<string[]>(first ? [first.id] : []);
  const [active, setActive] = useState<string | null>(first?.id ?? null);
  const [buffers, setBuffers] = useState<Record<string, string>>({});
  const [dialog, setDialog] = useState(false);
  const [newName, setNewName] = useState('main.js');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [linesAtSession, setLinesAtSession] = useState<Record<string, number>>({});
  const preRef = useRef<HTMLDivElement>(null);
  const gutRef = useRef<HTMLDivElement>(null);
  const file = files.find((f) => f.id === active);
  const text = active ? buffers[active] ?? file?.content ?? '' : '';
  const dirty = (id: string) => buffers[id] !== undefined && buffers[id] !== files.find((f) => f.id === id)?.content;
  const issues = useMemo(() => lint(text), [text]);
  const codeLines = text.split('\n').filter((l) => l.trim() && !/^\s*(\/\/|#)/.test(l)).length;
  const base = active ? linesAtSession[active] ?? Number(file?.meta?.sessionLines ?? 0) : 0;
  const newLines = Math.max(0, codeLines - base);
  const prog = Number(g.flags.projectProgress || 0);

  const save = (id = active) => {
    if (!id || buffers[id] === undefined) return;
    act((s) => { writeFile(s, id, buffers[id]); return ok('Saved'); }, { quiet: true });
    setMsg({ ok: true, text: 'Saved.' });
    sfx('click');
  };
  const create = () => {
    const n = newName.trim();
    if (!EXT.test(n)) { setMsg({ ok: false, text: 'Use a code extension: .js .ts .py .html .css .md .json .sql .sh' }); return; }
    const r = act((s) => {
      let fol = codeFolder(s);
      if (!fol) fol = makeFolder(s, 'Code', 'documents');
      if (s.files.some((f) => f.parent === fol!.id && f.name === n)) return fail('A file with that name exists.');
      const f = addFile(s, n, fol.id, 'text', '');
      return ok('Created', { id: f.id });
    }, { quiet: true });
    if (!r.ok) { setMsg({ ok: false, text: r.message }); return; }
    const id = String(r.data!.id);
    setOpenIds((o) => [...o, id]);
    setActive(id);
    setDialog(false);
    setMsg(null);
  };
  const session = () => {
    if (!active) return;
    if (newLines < LINES_FOR_SESSION) { setMsg({ ok: false, text: `Write ${LINES_FOR_SESSION - newLines} more ${LINES_FOR_SESSION - newLines === 1 ? 'line' : 'lines'} of code in this file first.` }); sfx('bad'); return; }
    if (issues.some((i) => !i.includes('TODO'))) { setMsg({ ok: false, text: 'Fix the bracket problems first: the build fails.' }); sfx('bad'); return; }
    save();
    const r = act((s) => {
      const res = workOnProject(s, 'forge');
      const f = s.files.find((x) => x.id === active);
      if (res.ok && f) f.meta = { ...(f.meta ?? {}), sessionLines: codeLines };
      return res;
    });
    setMsg({ ok: r.ok, text: r.message });
    sfx(r.ok ? 'good' : 'bad');
    if (r.ok) setLinesAtSession((m) => ({ ...m, [active]: codeLines }));
  };

  return (
    <div className="flex h-full bg-[#1e1f24] text-[#d4d4d4]">
      <div className="flex w-[200px] shrink-0 flex-col border-r border-white/10 bg-[#18191d]">
        <div className="flex items-center justify-between px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-white/50">Files <button aria-label="New file" className="rounded p-1 hover:bg-white/10" onClick={() => setDialog(true)}><FilePlus2 size={14} /></button></div>
        <div className="flex-1 overflow-auto">
          {files.length === 0 && <div className="px-3 text-[12px] text-white/50">No code yet. Create a file to start.</div>}
          {files.map((f) => <button key={f.id} onClick={() => { if (!openIds.includes(f.id)) setOpenIds((o) => [...o, f.id]); setActive(f.id); }} className={`flex w-full items-center gap-2 px-3 py-1 text-left text-[12.5px] ${active === f.id ? 'bg-white/10 text-white' : 'hover:bg-white/5'}`}><FileCode2 size={13} className="shrink-0 text-[#569cd6]" /><span className="truncate">{f.name}</span></button>)}
        </div>
        <div className="border-t border-white/10 p-3 text-[12px]">
          <div className="flex items-center gap-1.5 font-semibold text-white"><Hammer size={13} /> Portfolio project</div>
          <div className="mt-1 text-[11px] text-white/50">Each build session needs {LINES_FOR_SESSION} new lines of code in the open file (blank lines and comments don't count) and no bracket errors. 3 hours, {ENERGY.project} energy, +25% XP in Forge.</div>
          <div className="mt-2"><Progress value={prog / PROJECT_SESSIONS} /></div>
          <div className="mt-1 text-[11px] text-white/50">Session {prog}/{PROJECT_SESSIONS} · {g.projects} finished · {newLines}/{LINES_FOR_SESSION} new lines</div>
          {tier < 1 && <div className="mt-2 rounded-md border border-line p-2 text-[11.5px] text-white/60">Portfolio sessions need a tier-1 computer or better.{' '}<button className="underline" onClick={() => open('browser', 'crateful.shop')}>Shop for one</button></div>}
          <button className="btn btn-primary btn-sm mt-2 w-full" disabled={!active || tier < 1} onClick={session}>Build session</button>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-9 items-end gap-px overflow-x-auto bg-[#18191d]">
          {openIds.map((id) => {
            const f = files.find((x) => x.id === id);
            if (!f) return null;
            return (
              <div key={id} className={`flex h-8 items-center gap-2 px-3 text-[12.5px] ${active === id ? 'bg-[#1e1f24] text-white' : 'bg-[#25262b] text-white/60'}`}>
                <button onClick={() => setActive(id)}>{f.name}{dirty(id) ? ' •' : ''}</button>
                <button aria-label={`Close ${f.name}`} className="rounded p-0.5 hover:bg-white/10" onClick={() => { setOpenIds((o) => o.filter((x) => x !== id)); if (active === id) setActive(openIds.find((x) => x !== id) ?? null); }}><X size={12} /></button>
              </div>
            );
          })}
          <div className="ml-auto flex items-center pr-2"><button className="btn btn-ghost btn-sm text-white/80" disabled={!active || !dirty(active)} onClick={() => save()}><Save size={13} /> Save</button></div>
        </div>
        {file ? (
          <div className="relative min-h-0 flex-1 font-mono text-[13px] leading-[20px]">
            <div ref={gutRef} className="absolute inset-y-0 left-0 w-11 overflow-hidden border-r border-white/10 py-2 pr-2 text-right text-white/30 select-none">{text.split('\n').map((_, i) => <div key={i}>{i + 1}</div>)}</div>
            <div ref={preRef} aria-hidden className="pointer-events-none absolute inset-0 left-11 overflow-hidden whitespace-pre px-3 py-2">{highlight(text)}</div>
            <textarea aria-label="Code editor" spellCheck={false} className="absolute inset-0 left-11 resize-none whitespace-pre bg-transparent px-3 py-2 text-transparent caret-white outline-none" value={text}
              onChange={(e) => setBuffers((b) => ({ ...b, [active!]: e.target.value }))}
              onScroll={(e) => { if (preRef.current) { preRef.current.scrollTop = e.currentTarget.scrollTop; preRef.current.scrollLeft = e.currentTarget.scrollLeft; } if (gutRef.current) gutRef.current.scrollTop = e.currentTarget.scrollTop; }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
                if (e.key === 'Tab') { e.preventDefault(); const t = e.currentTarget; const st = t.selectionStart; const v = t.value.slice(0, st) + '  ' + t.value.slice(t.selectionEnd); setBuffers((b) => ({ ...b, [active!]: v })); requestAnimationFrame(() => { t.selectionStart = t.selectionEnd = st + 2; }); }
              }} />
          </div>
        ) : <div className="grid flex-1 place-items-center text-[13px] text-white/40">Open a file from the list, or create one.</div>}
        <div className="flex items-center gap-3 border-t border-white/10 bg-[#18191d] px-3 py-1 text-[11.5px]">
          {issues.length === 0 ? <span className="flex items-center gap-1 text-[#6a9955]"><CheckCircle2 size={12} /> No problems</span> : <span className="flex items-center gap-1 text-[#f0a33a]"><AlertTriangle size={12} /> {issues[0]}{issues.length > 1 ? ` (+${issues.length - 1} more)` : ''}</span>}
          {msg && <span className={`ml-auto ${msg.ok ? 'text-[#6a9955]' : 'text-[#f48771]'}`}>{msg.text}</span>}
        </div>
      </div>
      {dialog && (
        <Dialog title="New file" onClose={() => setDialog(false)} footer={<><button className="btn" onClick={() => setDialog(false)}>Cancel</button><button className="btn btn-primary" onClick={create}>Create</button></>}>
          <label className="text-[12px] text-muted" htmlFor="forge-name">File name (saved in Documents › Code)</label>
          <input id="forge-name" className="input mt-1 w-full" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} autoFocus />
          {msg && !msg.ok && <div className="mt-2 text-[12px] text-danger">{msg.text}</div>}
        </Dialog>
      )}
    </div>
  );
}
