import { useEffect, useState } from 'react';
import { Save, Printer, FolderOpen } from 'lucide-react';
import type { Win } from '../../store/os';
import { useOS } from '../../store/os';
import { useGame, useG } from '../../store/game';
import { pathOf } from '../../engine/files';
import { fmtDate } from '../../engine/calendar';
import { Empty } from '../../ui/common';
import { FileText } from 'lucide-react';

export function TextViewer({ win }: { win: Win }) {
  const file = useG((g) => g.files.find((f) => f.id === win.arg));
  const files = useG((g) => g.files);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const setTitle = useOS((s) => s.setTitle);
  const [text, setText] = useState(file?.content ?? '');
  const [dirty, setDirty] = useState(false);
  useEffect(() => { setText(file?.content ?? ''); setDirty(false); }, [file?.id]);
  useEffect(() => { setTitle(win.id, file ? `${file.name}${dirty ? ' •' : ''}` : 'Document Viewer'); }, [file?.name, dirty]);
  if (!file) return <Empty icon={FileText} title="File not found" text="It may have been deleted." />;
  const editable = file.kind === 'text';
  const save = () => { act((s) => { const f = s.files.find((x) => x.id === file.id); if (f) { f.content = text; f.size = Math.max(1, Math.round(text.length / 200)); } }, { quiet: true }); setDirty(false); };
  if (file.id === 'f_welcome' || file.name.endsWith('.txt') || editable) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex h-10 items-center gap-2 border-b border-line px-3 text-[12px] text-muted">
          <span className="flex-1 truncate">{pathOf({ files } as any, file.parent)}/{file.name}</span>
          {editable && <button className="btn btn-sm" disabled={!dirty} onClick={save}><Save size={13} /> Save</button>}
        </div>
        <textarea
          className="min-h-0 flex-1 resize-none bg-base p-4 font-mono text-[13px] leading-relaxed text-fg outline-none"
          value={text}
          readOnly={!editable}
          spellCheck={false}
          onChange={(e) => { setText(e.target.value); setDirty(true); }}
          onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); save(); } }}
        />
      </div>
    );
  }
  const isCert = file.kind === 'cert';
  return (
    <div className="flex h-full flex-col bg-[#525659]">
      <div className="flex h-10 items-center gap-2 border-b border-black/30 bg-[#323639] px-3 text-[12px] text-white/80">
        <span className="flex-1 truncate">{file.name}</span>
        <button className="btn btn-ghost btn-sm !text-white/80" onClick={() => open('files', file.parent)}><FolderOpen size={13} /> Show in folder</button>
        <button className="btn btn-ghost btn-sm !text-white/80" onClick={() => window.print()}><Printer size={13} /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        {isCert ? (
          <div className="selectable mx-auto max-w-[560px] rounded-sm bg-[#fffdf6] p-10 text-center text-[#2a2414] shadow-xl" style={{ border: '10px double #c49a2c' }}>
            {file.content!.split('\n').filter(Boolean).map((l, i) => (
              <div key={i} className={i === 0 ? 'text-[13px] font-semibold uppercase tracking-[0.3em] text-[#8a6d1f]' : i === 1 ? 'mt-6 font-serif text-[28px] font-bold' : 'mt-3 font-serif text-[15px]'}>{l}</div>
            ))}
            <div className="mx-auto mt-8 h-16 w-16 rounded-full border-4 border-[#c49a2c] bg-[#f3d77a]" />
          </div>
        ) : (
          <div className="selectable mx-auto max-w-[620px] whitespace-pre-wrap bg-white p-10 font-mono text-[12.5px] leading-relaxed text-[#1f2328] shadow-xl">
            {file.content}
            <div className="mt-8 border-t border-gray-200 pt-2 text-[10px] text-gray-400">Created {fmtDate(file.created, true)} · {file.size} KB</div>
          </div>
        )}
      </div>
    </div>
  );
}
