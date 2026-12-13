import { useState } from 'react';
import { Search, Check, Lock, Download, Trash2, Package } from 'lucide-react';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import { SOFTWARE } from '../../config/catalog';
import { installSoftware, uninstallSoftware } from '../../engine/shop';
import { currentStage, playerStage, computerTier } from '../../engine/jobs';
import { appRegistry } from '../registry';
import { AppIcon } from '../../ui/AppIcon';
import { sfx } from '../../os/sound';

/** Software id → app id in the registry. */
export const SOFTWARE_APP: Record<string, string> = { spreadsheet: 'spreadsheet', music: 'music', photos: 'photos', sitesmith: 'sitesmith', devkit: 'forge', cleaner: 'cleaner', ledgerpro: 'ledgerpro', canvas: 'canvas', company: 'company' };

export function SoftwareApp() {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'installed'>('all');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const stage = Math.max(currentStage(g), playerStage(g));
  // only list software whose app exists on this version of Ladder OS
  const list = SOFTWARE.filter((s) => appRegistry[SOFTWARE_APP[s.id]])
    .filter((s) => tab === 'all' || g.computer.installed.includes(s.id))
    .filter((s) => !q || (s.name + s.desc).toLowerCase().includes(q.toLowerCase()));

  const install = (id: string) => {
    setBusy(id);
    setTimeout(() => {
      const r = act((s) => installSoftware(s, id));
      setMsg((m) => ({ ...m, [id]: { ok: r.ok, text: r.message } }));
      setBusy(null);
      sfx(r.ok ? 'good' : 'bad');
    }, 900);
  };

  return (
    <div className="flex h-full flex-col bg-base">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3">
        <Package size={20} className="text-accent" />
        <div className="text-[16px] font-semibold">Software Center</div>
        <div className="ml-4 flex overflow-hidden rounded-lg border border-line text-[12.5px]">
          {(['all', 'installed'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 capitalize ${tab === t ? 'bg-accent text-accentfg' : 'hover:bg-hover'}`}>{t === 'all' ? 'Explore' : 'Installed'}</button>)}
        </div>
        <div className="relative ml-auto w-60">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input h-8 w-full pl-8 text-[12.5px]" placeholder="Search apps" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-5">
        <div className="mb-4 rounded-2xl bg-gradient-to-r from-[#5a3fd6] to-[#9478ff] p-5 text-white">
          <div className="text-[12px] font-semibold uppercase tracking-wider opacity-80">Your career unlocks software</div>
          <div className="mt-1 text-[18px] font-semibold">Stage {stage} · {computerTier(g) ? `computer tier ${computerTier(g)}` : 'starter computer'}</div>
          <div className="mt-1 max-w-[520px] text-[12.5px] opacity-90">Better jobs unlock professional tools that raise work scores. Installing from here is always safe; downloads from random websites are not.</div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-3">
          {list.map((s) => {
            const app = appRegistry[SOFTWARE_APP[s.id]];
            const inst = g.computer.installed.includes(s.id);
            const lockText = inst ? null
              : s.id === 'company' ? (g.businesses.length ? null : 'Register a company first')
              : s.id === 'devkit' ? (stage >= 3 || computerTier(g) >= 2 ? null : 'Stage 3 or tier-2 PC')
              : stage < s.minStage ? `Stage ${s.minStage}` : null;
            const m = msg[s.id];
            return (
              <div key={s.id} className="card flex flex-col gap-2">
                <div className="flex items-start gap-3">
                  <AppIcon icon={app.icon} colors={app.colors} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-semibold">{s.name}</div>
                    <div className="text-[11.5px] text-muted">{s.price ? `$${s.price}` : 'Free'} · {s.req}</div>
                  </div>
                </div>
                <div className="flex-1 text-[12.5px] text-muted">{s.desc}</div>
                {m && <div className={`text-[12px] ${m.ok ? 'text-[#38b867]' : 'text-[#ef5a5a]'}`}>{m.text}</div>}
                <div className="flex justify-end gap-2">
                  {inst ? (
                    <>
                      {!['music', 'photos'].includes(s.id) && <button className="btn btn-ghost btn-sm" onClick={() => { const r = act((st) => uninstallSoftware(st, s.id)); setMsg((mm) => ({ ...mm, [s.id]: { ok: r.ok, text: r.message } })); }}><Trash2 size={13} /> Remove</button>}
                      <button className="btn btn-sm" onClick={() => open(app.id)}><Check size={13} /> Open</button>
                    </>
                  ) : busy === s.id ? (
                    <div className="flex w-full items-center gap-2 text-[12px] text-muted"><div className="progress flex-1"><div className="progress-bar animate-[loadbar_0.9s_linear]" style={{ width: '100%' }} /></div>Installing…</div>
                  ) : lockText ? (
                    <span className="chip"><Lock size={11} /> {lockText}</span>
                  ) : (
                    <button className="btn btn-primary btn-sm" onClick={() => install(s.id)}><Download size={13} /> {s.price ? `Buy $${s.price}` : 'Install'}</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {!list.length && <div className="py-16 text-center text-[13px] text-muted">No apps match.</div>}
      </div>
    </div>
  );
}
