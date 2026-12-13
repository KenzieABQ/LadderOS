import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, ChevronRight, LayoutGrid, List, Search, FolderPlus, Eye, EyeOff, RotateCcw, X, Pencil, Trash2, FolderOpen, Info } from 'lucide-react';
import { Glossy, type IconName } from '../../ui/icons';
import { fileGlyph } from '../../ui/fileGlyph';
import type { FileNode } from '../../engine/types';
import type { Win } from '../../store/os';
import { useOS } from '../../store/os';
import { useGame, useG } from '../../store/game';
import { childrenOf, trashFile, restoreFile, deleteForever, emptyTrash, makeFolder, renameFile, pathOf, FOLDERS } from '../../engine/files';
import { fmtDate } from '../../engine/calendar';
import { Empty, Dialog } from '../../ui/common';
import { openFileById } from './openFile';

const SIDEBAR: { id: string; glyph: IconName }[] = [
  { id: 'home', glyph: 'home' },
  { id: 'documents', glyph: 'folder' },
  { id: 'resumes', glyph: 'folder' },
  { id: 'payslips', glyph: 'folder' },
  { id: 'certificates', glyph: 'folder' },
  { id: 'downloads', glyph: 'folder' },
  { id: 'pictures', glyph: 'folder' },
  { id: 'music', glyph: 'folder' },
];

const KIND_NAME: Record<string, string> = {
  folder: 'File folder', text: 'Text document', resume: 'Resume', payslip: 'Payslip', receipt: 'Receipt', cert: 'Certificate', pdf: 'PDF document',
  image: 'Image', audio: 'Audio file', exe: 'Application', zip: 'Compressed archive', sheet: 'Spreadsheet',
};
export const kindName = (f: FileNode) => KIND_NAME[f.kind] ?? 'File';
const sizeOf = (f: FileNode) => (f.size >= 1024 ? `${(f.size / 1024).toFixed(1)} MB` : `${f.size} KB`);

export function useOpenFile() {
  return (f: FileNode) => openFileById(f.id);
}

export function FilesApp({ win }: { win: Win }) {
  const files = useG((g) => g.files);
  const act = useGame((s) => s.act);
  const setTitle = useOS((s) => s.setTitle);
  const openFile = useOpenFile();
  const [cwd, setCwd] = useState(win.arg && files.some((f) => f.id === win.arg && f.kind === 'folder') ? win.arg : 'home');
  const [back, setBack] = useState<string[]>([]);
  const [fwd, setFwd] = useState<string[]>([]);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [q, setQ] = useState('');
  const [hidden, setHidden] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; id: string | null } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [props, setProps] = useState<FileNode | null>(null);
  const [moving, setMoving] = useState<FileNode | null>(null);

  useEffect(() => {
    if (win.arg && files.some((f) => f.id === win.arg && f.kind === 'folder')) go(win.arg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [win.argSeq]);

  const folder = files.find((f) => f.id === cwd);
  useEffect(() => { setTitle(win.id, folder ? folder.name : 'Files'); }, [folder?.name]);

  const go = (id: string) => {
    if (id === cwd) return;
    setBack((b) => [...b, cwd]);
    setFwd([]);
    setCwd(id);
    setSel(null);
  };

  const items = useMemo(() => {
    const st = { files } as any;
    let list: FileNode[] = q ? files.filter((f) => f.parent !== 'root' && f.name.toLowerCase().includes(q.toLowerCase()) && (cwd === 'trash' ? f.parent === 'trash' : f.parent !== 'trash')) : childrenOf(st, cwd);
    if (!hidden) list = list.filter((f) => !f.name.startsWith('.'));
    return list.sort((a, b) => (a.kind === 'folder' ? 0 : 1) - (b.kind === 'folder' ? 0 : 1) || a.name.localeCompare(b.name));
  }, [files, cwd, q, hidden]);

  const crumbs = useMemo(() => {
    const out: FileNode[] = [];
    let c = files.find((f) => f.id === cwd);
    while (c && c.parent !== 'root') {
      out.unshift(c);
      c = files.find((f) => f.id === c!.parent);
    }
    if (c) out.unshift(c);
    return out;
  }, [files, cwd]);

  const openItem = (f: FileNode) => {
    if (f.kind === 'folder') go(f.id);
    else if (cwd !== 'trash') openFile(f);
  };

  const selFile = sel ? files.find((f) => f.id === sel) ?? null : null;
  const wide = (win.max ? window.innerWidth : win.snap ? window.innerWidth / 2 : win.w) >= 940;
  const userFolders = files.filter((f) => f.kind === 'folder' && f.parent === 'home' && !f.system);
  const trashCount = files.filter((f) => f.parent === 'trash').length;

  return (
    <div className="flex h-full flex-col" onKeyDown={(e) => { if (e.ctrlKey && e.key.toLowerCase() === 'h') { e.preventDefault(); setHidden(!hidden); } if (e.key === 'Delete' && sel && cwd !== 'trash') act((s) => trashFile(s, sel)); }} tabIndex={0}>
      <div className="toolbar !gap-1">
        <button className="btn btn-ghost btn-sm !px-1.5" title="Back" disabled={!back.length} onClick={() => { const p = back[back.length - 1]; setBack(back.slice(0, -1)); setFwd([cwd, ...fwd]); setCwd(p); }}><ArrowLeft size={15} /></button>
        <button className="btn btn-ghost btn-sm !px-1.5" title="Forward" disabled={!fwd.length} onClick={() => { const n = fwd[0]; setFwd(fwd.slice(1)); setBack([...back, cwd]); setCwd(n); }}><ArrowRight size={15} /></button>
        <button className="btn btn-ghost btn-sm !px-1.5" title="Up one level" disabled={crumbs.length < 2} onClick={() => crumbs.length > 1 && go(crumbs[crumbs.length - 2].id)}><ArrowUp size={15} /></button>
        <div className="input flex min-w-0 flex-1 items-center gap-0.5 !px-1.5 text-[12.5px]">
          <Glossy name={folder ? fileGlyph(folder) : 'folder'} size={16} />
          {crumbs.map((c, i) => (
            <span key={c.id} className="flex items-center">
              {i > 0 && <ChevronRight size={12} className="text-muted" />}
              <button className={`rounded-[2px] px-1 py-0.5 hover:bg-hover ${i === crumbs.length - 1 ? 'font-semibold' : ''}`} onClick={() => go(c.id)}>{c.name}</button>
            </span>
          ))}
        </div>
        <div className="relative w-[190px]">
          <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${folder?.name ?? 'files'}`} className="input w-full !pl-7 !pr-6" />
          {q && <button className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted hover:text-fg" onClick={() => setQ('')}><X size={12} /></button>}
        </div>
      </div>
      <div className="flex h-9 shrink-0 items-center gap-0.5 border-b border-line bg-surface px-2 text-[12px]">
        {cwd !== 'trash' && <button className="btn btn-ghost btn-sm gap-1.5" onClick={() => act((s) => { const f = makeFolder(s, 'New Folder', cwd); setRenaming(f.id); })}><FolderPlus size={14} className="text-[#e0a400]" /> New folder</button>}
        <button className="btn btn-ghost btn-sm gap-1.5" disabled={!selFile} onClick={() => selFile && openItem(selFile)}><FolderOpen size={14} /> Open</button>
        {cwd !== 'trash' && <button className="btn btn-ghost btn-sm gap-1.5" disabled={!selFile || selFile.system} onClick={() => selFile && setRenaming(selFile.id)}><Pencil size={14} /> Rename</button>}
        {cwd !== 'trash' && <button className="btn btn-ghost btn-sm gap-1.5" disabled={!selFile || selFile.system} onClick={() => selFile && act((s) => trashFile(s, selFile.id))}><Trash2 size={14} className="text-danger" /> Delete</button>}
        {cwd === 'trash' && <button className="btn btn-ghost btn-sm gap-1.5" disabled={!selFile} onClick={() => selFile && act((s) => restoreFile(s, selFile.id))}><RotateCcw size={14} /> Restore</button>}
        {cwd === 'trash' && <button className="btn btn-ghost btn-sm gap-1.5" disabled={!trashCount} onClick={() => act((s) => emptyTrash(s))}><Trash2 size={14} className="text-danger" /> Empty Trash</button>}
        <button className="btn btn-ghost btn-sm gap-1.5" disabled={!selFile} onClick={() => selFile && setProps(selFile)}><Info size={14} /> Properties</button>
        <div className="mx-1 h-5 w-px bg-line" />
        <button className="btn btn-ghost btn-sm gap-1.5" title="Show hidden files (Ctrl+H)" onClick={() => setHidden(!hidden)}>{hidden ? <Eye size={14} /> : <EyeOff size={14} />} Hidden items</button>
        <div className="ml-auto flex">
          <button className={`btn btn-ghost btn-sm !px-1.5 ${view === 'grid' ? '!bg-hover' : ''}`} title="Large icons" onClick={() => setView('grid')}><LayoutGrid size={14} /></button>
          <button className={`btn btn-ghost btn-sm !px-1.5 ${view === 'list' ? '!bg-hover' : ''}`} title="Details" onClick={() => setView('list')}><List size={14} /></button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
      <div className="flex w-[180px] shrink-0 flex-col gap-px overflow-y-auto border-r border-line bg-surface p-1.5">
        <div className="px-2 pb-1 pt-1 text-[10.5px] font-bold uppercase tracking-wide text-muted">Quick access</div>
        {SIDEBAR.map((s) => {
          const f = files.find((x) => x.id === s.id);
          return (
            <button key={s.id} className={`side-item ${cwd === s.id ? 'active' : ''}`} onClick={() => go(s.id)}>
              <Glossy name={s.glyph} size={18} /> <span className="truncate">{f?.name ?? s.id}</span>
            </button>
          );
        })}
        {userFolders.length > 0 && <div className="mt-2 px-2 pb-1 text-[10.5px] font-bold uppercase tracking-wide text-muted">Folders</div>}
        {userFolders.map((f) => (
          <button key={f.id} className={`side-item ${cwd === f.id ? 'active' : ''}`} onClick={() => go(f.id)}><Glossy name="folder" size={18} /> <span className="truncate">{f.name}</span></button>
        ))}
        <div className="mt-auto" />
        <button className={`side-item ${cwd === 'trash' ? 'active' : ''}`} onClick={() => go('trash')}>
          <Glossy name={trashCount ? 'trashFull' : 'trash'} size={18} /> Trash {trashCount > 0 && <span className="ml-auto text-[11px] opacity-70">{trashCount}</span>}
        </button>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {cwd === 'trash' && trashCount > 0 && (
          <div className="flex items-center justify-between border-b border-line bg-surface px-4 py-2 text-[12.5px]">
            <span className="text-muted">Items in the trash can be restored until you empty it.</span>
            <button className="btn btn-danger btn-sm" onClick={() => act((s) => emptyTrash(s))}>Empty Trash</button>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto p-3" onMouseDown={() => setSel(null)} onContextMenu={(e) => { e.preventDefault(); if (e.target === e.currentTarget) setMenu({ x: e.clientX, y: e.clientY, id: null }); }}>
          {items.length === 0 ? (
            <Empty icon={cwd === 'trash' ? Trash2 : FolderOpen} title={q ? 'No matches' : cwd === 'trash' ? 'Trash is empty' : 'Folder is empty'} />
          ) : view === 'grid' ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-1">
              {items.map((f) => {
                return (
                  <div
                    key={f.id}
                    onMouseDown={(e) => { e.stopPropagation(); setSel(f.id); }}
                    onDoubleClick={() => openItem(f)}
                    onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setSel(f.id); setMenu({ x: e.clientX, y: e.clientY, id: f.id }); }}
                    className={`flex flex-col items-center gap-1 rounded-[3px] border p-1.5 pt-2 text-center ${sel === f.id ? 'border-accent/50 bg-accentsoft' : 'border-transparent hover:bg-hover'} ${f.name.startsWith('.') ? 'opacity-60' : ''}`}
                  >
                    <Glossy name={fileGlyph(f)} size={48} />
                    {renaming === f.id ? (
                      <input autoFocus defaultValue={f.name} className="input !h-6 w-full !px-1 text-center !text-[12px]" onBlur={(e) => { act((s) => renameFile(s, f.id, e.target.value)); setRenaming(null); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }} />
                    ) : (
                      <span className="line-clamp-2 break-words text-[12px] leading-tight">{f.name}</span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <table className="w-full text-[12px]">
              <thead className="text-left text-[11.5px] text-muted">
                <tr className="border-b border-line"><th className="px-2 py-1 font-normal">Name</th><th className="px-2 font-normal">Date modified</th><th className="px-2 font-normal">Type</th><th className="px-2 font-normal">Size</th>{q && <th className="px-2 font-normal">Location</th>}</tr>
              </thead>
              <tbody>
                {items.map((f) => {
                  return (
                    <tr key={f.id} onMouseDown={(e) => { e.stopPropagation(); setSel(f.id); }} onDoubleClick={() => openItem(f)} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setSel(f.id); setMenu({ x: e.clientX, y: e.clientY, id: f.id }); }} className={sel === f.id ? 'bg-accentsoft' : 'hover:bg-hover'}>
                      <td className="flex items-center gap-2 px-2 py-1"><Glossy name={fileGlyph(f)} size={18} /> {renaming === f.id ? <input autoFocus defaultValue={f.name} className="input !h-6 !px-1 !text-[12px]" onBlur={(e) => { act((s) => renameFile(s, f.id, e.target.value)); setRenaming(null); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }} /> : f.name}</td>
                      <td className="px-2 text-muted">{fmtDate(f.created)}</td>
                      <td className="px-2 text-muted">{kindName(f)}</td>
                      <td className="px-2 text-muted tnum">{f.kind === 'folder' ? `${childrenOf({ files } as any, f.id).length} items` : sizeOf(f)}</td>
                      {q && <td className="px-2 text-muted">{pathOf({ files } as any, f.parent)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {wide && (
        <div className="w-[210px] shrink-0 overflow-y-auto border-l border-line bg-surface p-4 text-[12px]">
          {selFile ? (
            <>
              <div className="flex justify-center py-2"><Glossy name={fileGlyph(selFile)} size={72} /></div>
              <div className="mt-2 break-words text-center text-[13px] font-bold">{selFile.name}</div>
              <div className="text-center text-muted">{kindName(selFile)}</div>
              <div className="mt-4 space-y-1.5">
                <div className="flex justify-between gap-2"><span className="text-muted">Size</span><span>{selFile.kind === 'folder' ? `${childrenOf({ files } as any, selFile.id).length} items` : sizeOf(selFile)}</span></div>
                <div className="flex justify-between gap-2"><span className="text-muted">Created</span><span>{fmtDate(selFile.created)}</span></div>
                <div className="flex justify-between gap-2"><span className="text-muted">Location</span><span className="truncate">{pathOf({ files } as any, selFile.parent)}</span></div>
              </div>
              {cwd !== 'trash' && <button className="btn btn-primary mt-4 w-full" onClick={() => openItem(selFile)}>Open</button>}
            </>
          ) : (
            <>
              <div className="flex justify-center py-2"><Glossy name={folder ? fileGlyph(folder) : 'folder'} size={72} /></div>
              <div className="mt-2 text-center text-[13px] font-bold">{folder?.name ?? 'Files'}</div>
              <div className="text-center text-muted">{items.length} items</div>
              <div className="mt-4 text-center text-muted">Select a file to see its details.</div>
            </>
          )}
        </div>
      )}
      </div>
      <div className="statusbar"><span>{items.length} items</span>{selFile && <span>1 item selected{selFile.kind !== 'folder' ? ` · ${sizeOf(selFile)}` : ''}</span>}<span className="ml-auto">{pathOf({ files } as any, cwd)}</span></div>
      {menu && (
        <>
          <div className="fixed inset-0 z-[9590]" onMouseDown={() => setMenu(null)} />
          <div className="anim-pop fixed z-[9600] w-52 rounded-[5px] border border-line bg-base p-1 shadow-2xl" style={{ left: menu.x, top: menu.y }}>
            {(() => {
              const f = files.find((x) => x.id === menu.id);
              const Item = ({ label, fn, danger, icon }: { label: string; fn: () => void; danger?: boolean; icon?: React.ReactNode }) => (
                <button className={`flex w-full items-center gap-2 rounded-[3px] px-3 py-1.5 text-left text-[12.5px] hover:bg-hover ${danger ? 'text-danger' : ''}`} onClick={() => { fn(); setMenu(null); }}>{icon}{label}</button>
              );
              if (!f) return (
                <>
                  {cwd !== 'trash' && <Item label="New folder" fn={() => act((s) => { const n = makeFolder(s, 'New Folder', cwd); setRenaming(n.id); })} />}
                  <Item label={hidden ? 'Hide hidden files' : 'Show hidden files'} fn={() => setHidden(!hidden)} />
                  <Item label={view === 'grid' ? 'List view' : 'Grid view'} fn={() => setView(view === 'grid' ? 'list' : 'grid')} />
                  {cwd === 'trash' && <Item label="Empty trash" danger fn={() => act((s) => emptyTrash(s))} />}
                </>
              );
              if (f.parent === 'trash') return (
                <>
                  <Item label="Restore" icon={<RotateCcw size={13} />} fn={() => act((s) => restoreFile(s, f.id))} />
                  <Item label="Delete permanently" danger fn={() => act((s) => deleteForever(s, f.id))} />
                  <Item label="Properties" fn={() => setProps(f)} />
                </>
              );
              return (
                <>
                  <Item label="Open" fn={() => openItem(f)} />
                  {!f.system && <Item label="Rename" fn={() => setRenaming(f.id)} />}
                  {!f.system && <Item label="Move to…" fn={() => setMoving(f)} />}
                  {!f.system && <Item label="Move to Trash" danger fn={() => act((s) => trashFile(s, f.id))} />}
                  <Item label="Properties" fn={() => setProps(f)} />
                </>
              );
            })()}
          </div>
        </>
      )}
      {props && (
        <Dialog title="Properties" onClose={() => setProps(null)}>
          <div className="space-y-1.5 text-[13px]">
            <div><span className="text-muted">Name:</span> {props.name}</div>
            <div><span className="text-muted">Type:</span> {kindName(props)}</div>
            <div><span className="text-muted">Location:</span> {pathOf({ files } as any, props.parent)}</div>
            <div><span className="text-muted">Size:</span> {props.size} KB</div>
            <div><span className="text-muted">Created:</span> {fmtDate(props.created, true)}</div>
            {props.trashedFrom && <div><span className="text-muted">Original location:</span> {pathOf({ files } as any, props.trashedFrom)}</div>}
          </div>
        </Dialog>
      )}
      {moving && (
        <Dialog title={`Move “${moving.name}”`} onClose={() => setMoving(null)}>
          <div className="max-h-64 space-y-0.5 overflow-y-auto">
            {files.filter((f) => f.kind === 'folder' && f.id !== 'trash' && f.parent !== 'trash' && f.id !== moving.id && f.parent !== 'root' || f.id === 'home').map((f) => (
              <button key={f.id} className="side-item w-full" onClick={() => { act((s) => { const x = s.files.find((y) => y.id === moving.id); if (x) x.parent = f.id; }); setMoving(null); }}>
                <Glossy name="folder" size={16} /> {pathOf({ files } as any, f.id)}
              </button>
            ))}
          </div>
        </Dialog>
      )}
    </div>
  );
}

export { FOLDERS };
