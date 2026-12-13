import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Search, StickyNote } from 'lucide-react';
import { useGame } from '../../store/game';
import { addFile, trashFile, renameFile } from '../../engine/files';
import { fmtDate } from '../../engine/calendar';
import { Empty } from '../../ui/common';

/** Notes are plain .txt files in Documents/Notes, so they also show up in Files and the terminal. */
export function NotesApp() {
  const game = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const [q, setQ] = useState('');
  const folder = game.files.find((f) => f.kind === 'folder' && f.parent === 'documents' && f.name === 'Notes');
  const notes = useMemo(() => (folder ? game.files.filter((f) => f.parent === folder.id && f.kind === 'text') : []).slice().sort((a, b) => Number(b.meta?.edited ?? b.created) - Number(a.meta?.edited ?? a.created)), [game.files, folder]);
  const [sel, setSel] = useState<string | null>(null);
  const current = notes.find((n) => n.id === sel) ?? notes[0];
  const [draft, setDraft] = useState(current?.content ?? '');

  useEffect(() => { setDraft(current?.content ?? ''); }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // autosave the draft a moment after typing stops
  useEffect(() => {
    if (!current || draft === current.content) return;
    const t = setTimeout(() => save(draft), 500);
    return () => clearTimeout(t);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const ensureFolder = (s: Parameters<Parameters<typeof act>[0]>[0]) => {
    let f = s.files.find((x) => x.kind === 'folder' && x.parent === 'documents' && x.name === 'Notes');
    if (!f) f = addFile(s, 'Notes', 'documents', 'folder', '');
    return f.id;
  };

  const create = () => {
    const id = act((s) => addFile(s, 'Untitled note.txt', ensureFolder(s), 'text', '', { edited: s.time.day * 2000 + s.time.minute }).id, { quiet: true });
    setSel(id);
  };

  const save = (text: string) => {
    if (!current) return;
    act((s) => {
      const f = s.files.find((x) => x.id === current.id);
      if (!f) return;
      f.content = text;
      f.size = Math.max(1, Math.round(text.length / 200));
      f.meta = { ...(f.meta ?? {}), edited: s.time.day * 2000 + s.time.minute };
      const first = text.split('\n')[0].trim().slice(0, 40).replace(/[\\/:*?"<>|]/g, '');
      if (first && f.name !== first + '.txt') renameFile(s, f.id, first + '.txt');
    }, { quiet: true });
  };

  const shown = notes.filter((n) => !q || n.name.toLowerCase().includes(q.toLowerCase()) || (n.content ?? '').toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="flex h-full bg-base">
      <div className="flex w-[230px] shrink-0 flex-col border-r border-line bg-surface/50">
        <div className="flex items-center gap-1.5 p-2">
          <div className="relative flex-1">
            <Search size={13} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input h-8 w-full pl-7 text-[12.5px]" placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <button className="btn btn-primary btn-sm h-8 w-8 !p-0" title="New note" onClick={create}><Plus size={15} /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-1.5 pb-2">
          {shown.map((n) => (
            <button key={n.id} onClick={() => { if (current && draft !== current.content) save(draft); setSel(n.id); }} className={`mb-0.5 w-full rounded-lg px-2.5 py-2 text-left ${current?.id === n.id ? 'bg-accentsoft' : 'hover:bg-hover'}`}>
              <div className="truncate text-[13px] font-semibold">{n.name.replace(/\.txt$/, '')}</div>
              <div className="truncate text-[11.5px] text-muted">{fmtDate(n.created)} · {(n.content ?? '').split('\n').slice(1).join(' ').slice(0, 40) || 'No additional text'}</div>
            </button>
          ))}
          {!shown.length && <div className="px-2 py-6 text-center text-[12px] text-muted">{q ? 'No matches.' : 'No notes yet.'}</div>}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {current ? (
          <>
            <div className="flex items-center justify-between border-b border-line px-4 py-2 text-[11.5px] text-muted">
              <span>Saved in Documents/Notes · {draft.length} characters</span>
              <button className="btn btn-ghost btn-sm" onClick={() => { act((s) => trashFile(s, current.id), { quiet: true }); setSel(null); }}><Trash2 size={13} /> Delete</button>
            </div>
            <textarea
              className="selectable flex-1 resize-none bg-transparent px-6 py-4 text-[14px] leading-relaxed outline-none"
              value={draft}
              placeholder="Start typing. The first line becomes the title."
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => draft !== current.content && save(draft)}
              autoFocus
            />
          </>
        ) : (
          <Empty icon={StickyNote} title="No note selected" text="Keep track of goals, interview answers or passwords you find." action={<button className="btn btn-primary" onClick={create}><Plus size={14} /> New note</button>} />
        )}
      </div>
    </div>
  );
}
