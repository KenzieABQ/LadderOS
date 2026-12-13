import { useState } from 'react';
import { Search, Lock, ArrowLeft, ShieldCheck } from 'lucide-react';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import { SOFTWARE } from '../../config/catalog';
import { installSoftware, uninstallSoftware } from '../../engine/shop';
import { currentStage, playerStage, computerTier } from '../../engine/jobs';
import { primary } from '../../engine/bank';
import type { GameState } from '../../engine/types';
import { appRegistry } from '../registry';
import { Glossy, type IconName } from '../../ui/icons';
import { sfx } from '../../os/sound';

/** Software id → app id in the registry. */
export const SOFTWARE_APP: Record<string, string> = { spreadsheet: 'spreadsheet', music: 'music', photos: 'photos', sitesmith: 'sitesmith', devkit: 'forge', cleaner: 'cleaner', ledgerpro: 'ledgerpro', canvas: 'canvas', company: 'company' };

type Category = 'Productivity' | 'Creative' | 'Development' | 'Utilities' | 'Business' | 'Multimedia';
/** Shelf details for each package: category, publisher and size on disk. All publishers are fictional. */
const PKG: Record<string, { cat: Category; publisher: string; size: string; version: string }> = {
  spreadsheet: { cat: 'Productivity', publisher: 'Northgrid Software', size: '84 MB', version: '7.2.1' },
  music: { cat: 'Multimedia', publisher: 'Windoes', size: '36 MB', version: '12.4' },
  photos: { cat: 'Multimedia', publisher: 'Windoes', size: '52 MB', version: '12.4' },
  sitesmith: { cat: 'Business', publisher: 'Sitesmith Labs', size: '210 MB', version: '3.8.0' },
  devkit: { cat: 'Development', publisher: 'Forgeworks', size: '640 MB', version: '2026.3' },
  cleaner: { cat: 'Utilities', publisher: 'Sweepsoft', size: '18 MB', version: '5.1.4' },
  ledgerpro: { cat: 'Business', publisher: 'Ledger & Lane', size: '120 MB', version: '11.0.2' },
  canvas: { cat: 'Creative', publisher: 'Brushline Studio', size: '1.2 GB', version: '9.6' },
  company: { cat: 'Business', publisher: 'Windoes Business', size: '96 MB', version: '4.0' },
};
const CATS: Category[] = ['Productivity', 'Creative', 'Development', 'Business', 'Utilities', 'Multimedia'];
const CAT_GLYPH: Record<Category, IconName> = { Productivity: 'spreadsheet', Creative: 'canvas', Development: 'forge', Business: 'company', Utilities: 'cleaner', Multimedia: 'music' };

type View = { kind: 'all' } | { kind: 'installed' } | { kind: 'cat'; cat: Category };

function lockFor(g: GameState, id: string, minStage: number) {
  const stage = Math.max(currentStage(g), playerStage(g));
  if (g.computer.installed.includes(id)) return null;
  if (id === 'company') return g.businesses.length ? null : 'Register a company first';
  if (id === 'devkit') return stage >= 3 || computerTier(g) >= 2 ? null : 'Needs stage 3 or a tier-2 PC';
  return stage < minStage ? `Needs career stage ${minStage}` : null;
}

/** Software Center: a package manager for the apps your career unlocks. */
export function SoftwareApp() {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [q, setQ] = useState('');
  const [view, setView] = useState<View>({ kind: 'all' });
  const [detail, setDetail] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const stage = Math.max(currentStage(g), playerStage(g));
  // only list software whose app exists on this version of Windoes 12
  const all = SOFTWARE.filter((s) => appRegistry[SOFTWARE_APP[s.id]]);
  const installedCount = all.filter((s) => g.computer.installed.includes(s.id)).length;
  const list = all
    .filter((s) => view.kind !== 'installed' || g.computer.installed.includes(s.id))
    .filter((s) => view.kind !== 'cat' || PKG[s.id]?.cat === view.cat)
    .filter((s) => !q || (s.name + s.desc + (PKG[s.id]?.publisher ?? '')).toLowerCase().includes(q.toLowerCase()));

  const install = (id: string) => {
    setBusy(id);
    setTimeout(() => {
      const r = act((s) => installSoftware(s, id));
      setMsg((m) => ({ ...m, [id]: { ok: r.ok, text: r.message } }));
      setBusy(null);
      sfx(r.ok ? 'good' : 'bad');
    }, 1100);
  };
  const remove = (id: string) => {
    const r = act((st) => uninstallSoftware(st, id));
    setMsg((mm) => ({ ...mm, [id]: { ok: r.ok, text: r.message } }));
  };
  const go = (v: View) => { setView(v); setDetail(null); };

  const Action = ({ id, price, minStage, big }: { id: string; price: number; minStage: number; big?: boolean }) => {
    const inst = g.computer.installed.includes(id);
    const lock = lockFor(g, id, minStage);
    const app = appRegistry[SOFTWARE_APP[id]];
    const cls = big ? '' : 'btn-sm w-full';
    if (busy === id) return <div className={`flex items-center gap-2 text-[11.5px] text-muted ${big ? 'w-[180px]' : 'w-full'}`}><div className="progress flex-1"><div className="progress-bar animate-[loadbar_1.1s_linear]" style={{ width: '100%' }} /></div>Installing</div>;
    if (inst) return <button className={`btn ${cls}`} onClick={(e) => { e.stopPropagation(); open(app.id); }}>Open</button>;
    if (lock) return <button className={`btn ${cls} !cursor-not-allowed opacity-70`} disabled title={lock}><Lock size={12} /> Locked</button>;
    return <button className={`btn btn-primary ${cls}`} onClick={(e) => { e.stopPropagation(); install(id); }}>{price ? `Buy $${price}` : 'Install'}</button>;
  };

  const d = detail ? all.find((s) => s.id === detail) : null;

  return (
    <div className="flex h-full flex-col bg-base">
      <div className="toolbar">
        {d ? <button className="btn btn-ghost btn-sm !px-1.5" title="Back" onClick={() => setDetail(null)}><ArrowLeft size={15} /></button> : <Glossy name="software" size={22} />}
        <div className="text-[13px] font-bold">{d ? d.name : view.kind === 'installed' ? 'Installed' : view.kind === 'cat' ? view.cat : 'All Packages'}</div>
        <div className="relative ml-auto w-[230px]">
          <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input w-full !pl-7" placeholder="Search packages" value={q} onChange={(e) => { setQ(e.target.value); setDetail(null); }} />
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="w-[190px] shrink-0 overflow-y-auto border-r border-line bg-surface p-1.5">
          <button className={`side-item w-full ${view.kind === 'all' && !d ? 'active' : ''}`} onClick={() => go({ kind: 'all' })}><Glossy name="software" size={18} /> All Packages <span className="ml-auto text-[11px] opacity-70">{all.length}</span></button>
          <button className={`side-item w-full ${view.kind === 'installed' && !d ? 'active' : ''}`} onClick={() => go({ kind: 'installed' })}><Glossy name="storage" size={18} /> Installed <span className="ml-auto text-[11px] opacity-70">{installedCount}</span></button>
          <div className="px-2 pb-0.5 pt-3 text-[10.5px] font-bold uppercase tracking-wide text-muted">Categories</div>
          {CATS.filter((c) => all.some((s) => PKG[s.id]?.cat === c)).map((c) => (
            <button key={c} className={`side-item w-full ${view.kind === 'cat' && view.cat === c && !d ? 'active' : ''}`} onClick={() => go({ kind: 'cat', cat: c })}><Glossy name={CAT_GLYPH[c]} size={18} /> {c}</button>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-y-auto">
          {d ? (
            <div className="p-6">
              <div className="flex items-start gap-5">
                <Glossy name={appRegistry[SOFTWARE_APP[d.id]].glyph} size={88} />
                <div className="min-w-0 flex-1">
                  <div className="text-[20px] font-bold">{d.name}</div>
                  <div className="text-[12.5px] text-muted">{PKG[d.id]?.publisher} · {PKG[d.id]?.cat}</div>
                  <div className="mt-3 flex items-center gap-3">
                    <Action id={d.id} price={d.price} minStage={d.minStage} big />
                    {g.computer.installed.includes(d.id) && !['music', 'photos'].includes(d.id) && <button className="btn" onClick={() => remove(d.id)}>Uninstall</button>}
                  </div>
                  {msg[d.id] && <div className={`mt-2 text-[12px] ${msg[d.id].ok ? 'text-[#2e9e57]' : 'text-danger'}`}>{msg[d.id].text}</div>}
                </div>
              </div>
              <div className="mt-6 grid grid-cols-[1fr_220px] gap-6">
                <div>
                  <div className="mb-1.5 text-[13px] font-bold">Description</div>
                  <p className="text-[13px] leading-relaxed">{d.desc}</p>
                  <div className="mb-1.5 mt-5 text-[13px] font-bold">Requirements</div>
                  <p className="text-[13px]">{d.req}</p>
                  {lockFor(g, d.id, d.minStage) && <p className="mt-1 flex items-center gap-1.5 text-[12.5px] text-danger"><Lock size={12} /> {lockFor(g, d.id, d.minStage)}. You are at stage {stage}.</p>}
                </div>
                <div className="card space-y-1.5 p-3 text-[12px]">
                  {[['Version', PKG[d.id]?.version], ['Publisher', PKG[d.id]?.publisher], ['Size', PKG[d.id]?.size], ['Price', d.price ? `$${d.price}` : 'Free'], ['Status', g.computer.installed.includes(d.id) ? 'Installed' : 'Not installed']].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2"><span className="text-muted">{k}</span><span className="text-right font-semibold">{v}</span></div>
                  ))}
                  <div className="flex items-center gap-1.5 border-t border-line pt-2 text-[11.5px] text-[#2e9e57]"><ShieldCheck size={13} /> Verified publisher</div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4">
              {view.kind === 'all' && !q && (
                <div className="mb-4 flex items-center gap-4 rounded-[6px] border border-line p-4" style={{ background: 'linear-gradient(120deg, color-mix(in srgb, var(--accent) 18%, var(--surface)), var(--surface) 70%)' }}>
                  <Glossy name="software" size={52} />
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold">Your career unlocks software</div>
                    <div className="mt-0.5 text-[12px] text-muted">Stage {stage} · {computerTier(g) ? `computer tier ${computerTier(g)}` : 'starter computer'}. Professional tools raise your work scores. Packages here are verified; downloads from random websites are not.</div>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(178px,1fr))] gap-3">
                {list.map((s) => {
                  const app = appRegistry[SOFTWARE_APP[s.id]];
                  const inst = g.computer.installed.includes(s.id);
                  const lock = lockFor(g, s.id, s.minStage);
                  return (
                    <div key={s.id} onClick={() => setDetail(s.id)} className="card flex cursor-pointer flex-col items-center p-3 pt-4 text-center transition hover:border-accent hover:shadow-md">
                      <Glossy name={app.glyph} size={56} />
                      <div className="mt-2 line-clamp-1 text-[13px] font-bold">{s.name}</div>
                      <div className="text-[11px] text-muted">{PKG[s.id]?.publisher}</div>
                      <div className={`mb-2 mt-1 text-[11px] ${inst ? 'text-[#2e9e57]' : lock ? 'text-muted' : 'text-accent'}`}>{inst ? 'Installed' : lock ?? (s.price ? `$${s.price}` : 'Free')}</div>
                      <div className="mt-auto w-full"><Action id={s.id} price={s.price} minStage={s.minStage} /></div>
                      {msg[s.id] && !msg[s.id].ok && <div className="mt-1.5 text-[11px] text-danger">{msg[s.id].text}</div>}
                    </div>
                  );
                })}
              </div>
              {!list.length && <div className="py-16 text-center text-[13px] text-muted">{view.kind === 'installed' ? 'Nothing installed yet.' : 'No packages match.'}</div>}
            </div>
          )}
        </div>
      </div>
      <div className="statusbar"><span>{installedCount} of {all.length} packages installed</span><span className="ml-auto">Main account ${Math.floor(primary(g).balance).toLocaleString()}</span></div>
    </div>
  );
}
