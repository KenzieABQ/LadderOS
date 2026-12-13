import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ImageOff, FolderOpen, Trash2, Grid2x2 } from 'lucide-react';
import type { Win } from '../../store/os';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import { trashFile } from '../../engine/files';
import { fmtDate } from '../../engine/calendar';
import { Empty } from '../../ui/common';
import { PhotoArt } from './PhotoArt';

export function PhotosApp({ win }: { win: Win }) {
  const files = useGame((s) => s.game!.files);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const photos = files.filter((f) => f.kind === 'image' && f.parent !== 'trash');
  const [view, setView] = useState<string | null>(null);
  useEffect(() => { if (win.arg && files.some((f) => f.id === win.arg)) setView(String(win.arg)); }, [win.arg, win.argSeq]); // eslint-disable-line react-hooks/exhaustive-deps
  const idx = photos.findIndex((p) => p.id === view);
  const cur = idx >= 0 ? photos[idx] : null;

  if (cur) {
    return (
      <div className="flex h-full flex-col bg-[#0d0e12] text-white outline-none" tabIndex={0} onKeyDown={(e) => {
        if (e.key === 'ArrowRight' && idx < photos.length - 1) setView(photos[idx + 1].id);
        if (e.key === 'ArrowLeft' && idx > 0) setView(photos[idx - 1].id);
        if (e.key === 'Escape') setView(null);
      }}>
        <div className="flex items-center gap-2 px-3 py-2 text-[12.5px]">
          <button className="btn btn-ghost btn-sm !text-white" onClick={() => setView(null)}><Grid2x2 size={14} /> All photos</button>
          <div className="flex-1 truncate text-center font-medium">{cur.name}</div>
          <button className="btn btn-ghost btn-sm !text-white" onClick={() => open('files', cur.parent)}><FolderOpen size={14} /></button>
          <button className="btn btn-ghost btn-sm !text-white" onClick={() => { act((s) => trashFile(s, cur.id), { quiet: true }); setView(null); }}><Trash2 size={14} /></button>
        </div>
        <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
          <PhotoArt scene={cur.content ?? ''} seed={cur.id} className="max-h-full max-w-full rounded shadow-2xl" />
          {idx > 0 && <button className="absolute left-3 grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20" onClick={() => setView(photos[idx - 1].id)}><ChevronLeft /></button>}
          {idx < photos.length - 1 && <button className="absolute right-3 grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20" onClick={() => setView(photos[idx + 1].id)}><ChevronRight /></button>}
        </div>
        <div className="px-3 pb-2 text-center text-[11.5px] text-white/60">{fmtDate(cur.created)} · {cur.size} KB · {idx + 1} of {photos.length}</div>
      </div>
    );
  }
  return (
    <div className="h-full overflow-y-auto bg-base p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h1 className="text-[20px] font-semibold">Photos</h1>
        <span className="text-[12px] text-muted">{photos.length} items</span>
      </div>
      {!photos.length ? (
        <Empty icon={ImageOff} title="No photos" text="Photos you save or download appear here." />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-2">
          {photos.map((p) => (
            <button key={p.id} onClick={() => setView(p.id)} className="group overflow-hidden rounded-lg bg-surface text-left">
              <div className="aspect-[4/3] overflow-hidden"><PhotoArt scene={p.content ?? ''} seed={p.id} className="h-full w-full transition group-hover:scale-105" /></div>
              <div className="truncate px-2 py-1.5 text-[12px]">{p.name}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
