import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight, Search, Lock, Check, Download, Upload, Save, Sparkles, Copy, ClipboardPaste } from 'lucide-react';
import { storagePersistent } from '../../store/storage';
import { hostDownloads } from '../../os/hostDownloads';
import type { Win } from '../../store/os';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import { Wallpaper, WALLPAPERS } from '../../ui/Wallpaper';
import { Toggle, Progress, Dialog } from '../../ui/common';
import { cleanComputer, computerSpeed } from '../../engine/shop';
import { DIFFICULTY } from '../../config/economy';
import { money } from '../../engine/calendar';
import { sfx } from '../../os/sound';
import { Glossy, type IconName } from '../../ui/icons';

export const THEMES: { id: string; name: string; colors: [string, string, string]; flag?: string; unlock?: string }[] = [
  { id: 'graphite', name: 'Graphite', colors: ['#17181d', '#22242b', '#e8e9ee'] },
  { id: 'daylight', name: 'Daylight', colors: ['#f4f5f8', '#ffffff', '#1d2029'] },
  { id: 'fjord', name: 'Fjord', colors: ['#0f1a24', '#162433', '#dfe9f2'] },
  { id: 'ember', name: 'Ember', colors: ['#1b1513', '#271d1a', '#f1e6e1'] },
  { id: 'moss', name: 'Moss', colors: ['#121a14', '#1a261d', '#e2eee4'], flag: 'theme_moss', unlock: '$5,000 net worth' },
  { id: 'brass', name: 'Brass', colors: ['#1a1710', '#262116', '#f0e8d4'], flag: 'theme_brass', unlock: '$50,000 net worth' },
  { id: 'gold', name: 'Gold Leaf', colors: ['#fbf7ec', '#fffdf6', '#2b2410'], flag: 'theme_gold', unlock: '$250,000 net worth' },
];
const ACCENTS = [
  { id: 'violet', c: '#8b6cff' },
  { id: 'teal', c: '#17b3a0' },
  { id: 'amber', c: '#f0a12f' },
  { id: 'rose', c: '#ef5a7e' },
  { id: 'blue', c: '#4a8bff' },
  { id: 'green', c: '#38b867' },
];

type Section = 'home' | 'appearance' | 'sound' | 'time' | 'gameplay' | 'privacy' | 'performance' | 'saves' | 'accessibility' | 'about';
type SectionDef = { id: Exclude<Section, 'home'>; name: string; glyph: IconName; desc: string; group: 'Personalisation' | 'System' | 'Game' };
const SECTIONS: SectionDef[] = [
  { id: 'appearance', name: 'Appearance', glyph: 'appearance', desc: 'Theme, accent colour and wallpaper', group: 'Personalisation' },
  { id: 'sound', name: 'Sound', glyph: 'sound', desc: 'Volume and system sounds', group: 'Personalisation' },
  { id: 'accessibility', name: 'Accessibility', glyph: 'accessibility', desc: 'Motion, text and shortcuts', group: 'Personalisation' },
  { id: 'time', name: 'Date & Time', glyph: 'clock', desc: 'Clock format and game speed', group: 'System' },
  { id: 'performance', name: 'Performance', glyph: 'performance', desc: 'Computer speed, junk files and malware', group: 'System' },
  { id: 'saves', name: 'Saves & Backup', glyph: 'storage', desc: 'Save now, export and import', group: 'System' },
  { id: 'about', name: 'System Info', glyph: 'info', desc: 'Windoes edition and your hardware', group: 'System' },
  { id: 'gameplay', name: 'Gameplay', glyph: 'gamepad', desc: 'Autopilot, tutorial and difficulty', group: 'Game' },
  { id: 'privacy', name: 'Privacy & Gambling', glyph: 'privacy', desc: 'Hide casinos, ads and promo mail', group: 'Game' },
];
const GROUPS: SectionDef['group'][] = ['Personalisation', 'System', 'Game'];

function Row({ title, desc, children }: { title: string; desc?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-line px-4 py-3 last:border-0">
      <div>
        <div className="text-[13.5px] font-medium">{title}</div>
        {desc && <div className="text-[12px] text-muted">{desc}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="mb-5">
      {title && <div className="mb-1.5 px-1 text-[12px] font-semibold uppercase tracking-wide text-muted">{title}</div>}
      <div className="card overflow-hidden !p-0">{children}</div>
    </div>
  );
}

export function SettingsApp({ win }: { win: Win }) {
  const valid = (a: unknown): a is Section => typeof a === 'string' && SECTIONS.some((x) => x.id === a);
  const [sec, setSec] = useState<Section>(valid(win.arg) ? win.arg : 'home');
  const [q, setQ] = useState('');
  useEffect(() => { if (valid(win.arg)) setSec(win.arg); }, [win.arg, win.argSeq]);
  const narrow = win.w < 700 && !win.max;
  const cur = SECTIONS.find((x) => x.id === sec);
  const open = (id: Section) => { setSec(id); setQ(''); sfx('click'); };
  return (
    <div className="flex h-full flex-col bg-base">
      <div className="toolbar">
        <button className="btn btn-ghost btn-sm !px-1.5" disabled={sec === 'home'} onClick={() => open('home')} title="Back to Control Panel"><ArrowLeft size={15} /></button>
        <div className="flex min-w-0 items-center gap-1.5 text-[12px]">
          <button className="text-muted hover:text-fg hover:underline" onClick={() => open('home')}>Control Panel</button>
          {cur && <><ChevronRight size={12} className="text-muted" /><span className="truncate font-semibold">{cur.name}</span></>}
        </div>
        <div className="relative ml-auto w-[210px]">
          <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input w-full !pl-7" placeholder="Search Control Panel" value={q} onChange={(e) => { setQ(e.target.value); if (e.target.value) setSec('home'); }} />
        </div>
      </div>
      {sec === 'home' || !cur ? (
        <CPHome q={q} open={open} />
      ) : (
        <div className="flex min-h-0 flex-1">
          <div className={`${narrow ? 'w-[52px]' : 'w-[200px]'} shrink-0 overflow-y-auto border-r border-line bg-surface p-1.5`}>
            {GROUPS.map((g) => (
              <div key={g} className="mb-1.5">
                {!narrow && <div className="px-2 pb-0.5 pt-1.5 text-[10.5px] font-bold uppercase tracking-wide text-muted">{g}</div>}
                {SECTIONS.filter((x) => x.group === g).map((x) => (
                  <button key={x.id} title={x.name} className={`side-item w-full ${sec === x.id ? 'active' : ''}`} onClick={() => open(x.id)}>
                    <Glossy name={x.glyph} size={18} />
                    {!narrow && <span className="truncate">{x.name}</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="min-w-0 flex-1 overflow-y-auto px-6 py-5">
            <div className="mb-4 flex items-center gap-3">
              <Glossy name={cur.glyph} size={36} />
              <div>
                <h1 className="text-[18px] font-bold leading-tight">{cur.name}</h1>
                <div className="text-[12px] text-muted">{cur.desc}</div>
              </div>
            </div>
            {sec === 'appearance' && <AppearanceSection />}
            {sec === 'sound' && <SoundSection />}
            {sec === 'time' && <TimeSection />}
            {sec === 'gameplay' && <GameplaySection />}
            {sec === 'privacy' && <PrivacySection />}
            {sec === 'performance' && <PerformanceSection />}
            {sec === 'saves' && <SavesSection />}
            {sec === 'accessibility' && <AccessSection />}
            {sec === 'about' && <AboutSection />}
          </div>
        </div>
      )}
      <div className="statusbar">
        <span>{cur ? cur.name : `${SECTIONS.length} items`}</span>
        <span className="ml-auto">Changes apply right away</span>
      </div>
    </div>
  );
}

function CPHome({ q, open }: { q: string; open: (id: Section) => void }) {
  const t = q.trim().toLowerCase();
  const match = (x: SectionDef) => !t || (x.name + ' ' + x.desc + ' ' + x.group).toLowerCase().includes(t);
  const any = SECTIONS.some(match);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
      {!any && <div className="py-16 text-center text-[13px] text-muted">Nothing in Control Panel matches “{q.trim()}”.</div>}
      {GROUPS.map((g) => {
        const items = SECTIONS.filter((x) => x.group === g && match(x));
        if (!items.length) return null;
        return (
          <div key={g} className="mb-5">
            <div className="mb-2 flex items-center gap-2 text-[12.5px] font-bold">
              {g}
              <div className="h-px flex-1 bg-line" />
            </div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-1">
              {items.map((x) => (
                <button key={x.id} onClick={() => open(x.id)} className="flex items-center gap-3 rounded-[4px] border border-transparent p-2.5 text-left hover:border-accent/40 hover:bg-hover">
                  <Glossy name={x.glyph} size={44} />
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold">{x.name}</div>
                    <div className="text-[11.5px] leading-snug text-muted">{x.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function useSettings() {
  const settings = useGame((s) => s.game!.settings);
  const flags = useGame((s) => s.game!.flags);
  const act = useGame((s) => s.act);
  const set = <K extends keyof typeof settings>(k: K, v: (typeof settings)[K]) => act((s) => { s.settings[k] = v; }, { quiet: true });
  return { settings, flags, set, act };
}

function AppearanceSection() {
  const { settings, flags, set } = useSettings();
  return (
    <>
      <Group title="Theme">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3 p-4">
          {THEMES.map((t) => {
            const locked = t.flag && !flags[t.flag];
            return (
              <button key={t.id} disabled={!!locked} onClick={() => { set('theme', t.id); sfx('click'); }} className={`group relative overflow-hidden rounded-xl border-2 text-left transition ${settings.theme === t.id ? 'border-accent' : 'border-line hover:border-muted'} ${locked ? 'cursor-not-allowed opacity-60' : ''}`}>
                <div className="flex h-16 flex-col gap-1 p-2" style={{ background: t.colors[0] }}>
                  <div className="h-2 w-10 rounded-full" style={{ background: t.colors[2], opacity: 0.7 }} />
                  <div className="flex-1 rounded-md" style={{ background: t.colors[1] }} />
                </div>
                <div className="flex items-center justify-between px-2 py-1.5 text-[12px] font-medium">
                  {t.name}
                  {settings.theme === t.id && <Check size={13} className="text-accent" />}
                  {locked && <Lock size={12} className="text-muted" />}
                </div>
                {locked && <div className="px-2 pb-1.5 text-[10.5px] text-muted">Unlocks at {t.unlock}</div>}
              </button>
            );
          })}
        </div>
      </Group>
      <Group title="Accent colour">
        <div className="flex gap-3 p-4">
          {ACCENTS.map((a) => (
            <button key={a.id} title={a.id} onClick={() => set('accent', a.id)} className="grid h-9 w-9 place-items-center rounded-full ring-offset-2 ring-offset-[var(--surface)] transition hover:scale-110" style={{ background: a.c, boxShadow: settings.accent === a.id ? `0 0 0 2px var(--surface), 0 0 0 4px ${a.c}` : undefined }}>
              {settings.accent === a.id && <Check size={16} className="text-white" />}
            </button>
          ))}
        </div>
      </Group>
      <Group title="Background">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3 p-4">
          {WALLPAPERS.map((w) => {
            const locked = w.flag && !flags[w.flag];
            return (
              <button key={w.id} disabled={!!locked} onClick={() => set('wallpaper', w.id)} className={`relative overflow-hidden rounded-xl border-2 text-left ${settings.wallpaper === w.id ? 'border-accent' : 'border-transparent hover:border-line'} ${locked ? 'cursor-not-allowed' : ''}`}>
                <div className="relative h-[84px] overflow-hidden">
                  <Wallpaper id={w.id} className="!absolute" />
                  {locked && <div className="absolute inset-0 grid place-items-center bg-black/55 text-[11px] text-white backdrop-blur-sm"><div className="flex flex-col items-center gap-1"><Lock size={14} />{w.unlock}</div></div>}
                </div>
                <div className="bg-surface px-2 py-1.5 text-[12px] font-medium">{w.name}</div>
              </button>
            );
          })}
        </div>
      </Group>
    </>
  );
}

function SoundSection() {
  const { settings, set } = useSettings();
  return (
    <Group>
      <Row title="Sound effects" desc="Clicks, notifications, cash register on payday.">
        <Toggle on={settings.sound} onChange={(v) => set('sound', v)} />
      </Row>
      <Row title="Volume" desc={`${Math.round(settings.volume * 100)}%`}>
        <input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => set('volume', Number(e.target.value))} onMouseUp={() => sfx('notify')} className="w-48 accent-[var(--accent)]" />
      </Row>
      <Row title="Test sound">
        <button className="btn btn-sm" onClick={() => sfx('coin')}>Play</button>
      </Row>
    </Group>
  );
}

function TimeSection() {
  const { settings, set } = useSettings();
  const speed = useOS((s) => s.speed);
  const setSpeed = useOS((s) => s.setSpeed);
  return (
    <>
      <Group>
        <Row title="24-hour clock" desc="Show 18:30 instead of 6:30 PM.">
          <Toggle on={settings.clock24} onChange={(v) => set('clock24', v)} />
        </Row>
        <Row title="Game speed" desc="One game day takes about 8 minutes at 1x. Time stops while the game is closed.">
          <div className="flex overflow-hidden rounded-lg border border-line">
            {[0, 1, 2, 4].map((sp) => (
              <button key={sp} onClick={() => setSpeed(sp as 0 | 1 | 2 | 4)} className={`px-3 py-1 text-[12.5px] ${speed === sp ? 'bg-accent text-accentfg' : 'hover:bg-hover'}`}>{sp === 0 ? 'Pause' : sp + 'x'}</button>
            ))}
          </div>
        </Row>
      </Group>
      <div className="text-[12px] text-muted">There are no real-life timers, daily resets or streaks in Ladderbound. Everything waits in game days.</div>
    </>
  );
}

function GameplaySection() {
  const { settings, set } = useSettings();
  const g = useGame((s) => s.game!);
  return (
    <>
      <Group>
        <Row title="Work autopilot" desc="Skip the work mini-task and get a steady score (lower than doing it well, and slower XP).">
          <Toggle on={settings.autopilotWork} onChange={(v) => set('autopilotWork', v)} />
        </Row>
        <Row title="Difficulty" desc={`Bills ×${DIFFICULTY[g.difficulty].costMult}, pay ×${DIFFICULTY[g.difficulty].payMult}. Chosen when the life started.`}>
          <span className="chip capitalize">{g.difficulty}</span>
        </Row>
        <Row title="Scenario"><span className="chip capitalize">{g.scenario === 'standard' ? 'Standard start' : g.scenario}</span></Row>
        <Row title="Generation" desc="Legacy: your heirs keep part of your skills.">
          <span className="chip">{g.generation} of 5</span>
        </Row>
      </Group>
      <Group title="Guide">
        <Row title="First-week guide" desc="The coach card that walks you through your first job.">
          <Toggle on={!!g.tutorial.active} onChange={(v) => useGame.getState().act((s) => { s.tutorial.active = v; }, { quiet: true })} />
        </Row>
      </Group>
    </>
  );
}

function PrivacySection() {
  const { settings, set } = useSettings();
  const g = useGame((s) => s.game!);
  const pl = g.stats.gamblingNet;
  return (
    <>
      <Group title="Gambling">
        <Row title="Hide all gambling content" desc="Removes casino sites from search, links, mail promos and ads. Takes effect immediately.">
          <Toggle on={settings.hideGambling} onChange={(v) => set('hideGambling', v)} />
        </Row>
        <Row title="Lifetime gambling result" desc="Play money only. Gambling winnings never count towards career stages.">
          <span className={`tnum font-semibold ${pl < 0 ? 'text-[#ef5a5a]' : pl > 0 ? 'text-[#38b867]' : ''}`}>{money(pl, true)}</span>
        </Row>
      </Group>
      <Group title="Privacy">
        <Row title="Saved passwords" desc="Stored by the in-game browser for in-game sites.">
          <span className="chip">{Object.keys(g.browser.savedPasswords).length}</span>
        </Row>
        <Row title="Real-world data" desc="Ladderbound never connects to the internet and no in-game site asks for your real details.">
          <span className="chip">Offline</span>
        </Row>
      </Group>
    </>
  );
}

function PerformanceSection() {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const speed = computerSpeed(g);
  const [msg, setMsg] = useState('');
  const tiers = ['Budget', 'Office', 'Workstation', 'Pro', 'Flagship'];
  return (
    <>
      <Group title="This computer">
        <Row title="Processor" desc={`${tiers[g.computer.cpu]} tier`}><span className="chip">Tier {g.computer.cpu + 1}</span></Row>
        <Row title="Memory" desc={`${[4, 8, 16, 32, 64][g.computer.ram]} GB`}><span className="chip">Tier {g.computer.ram + 1}</span></Row>
        <Row title="Storage" desc={`${[128, 256, 512, 1024, 2048][g.computer.storage]} GB, ${g.computer.junk} MB of junk files`}><span className="chip">Tier {g.computer.storage + 1}</span></Row>
        <Row title="Graphics" desc="Helps creative and engineering work."><span className="chip">Tier {g.computer.gpu + 1}</span></Row>
      </Group>
      <Group title="Health">
        <div className="px-4 py-3">
          <div className="mb-1 flex justify-between text-[13px]"><span>Overall speed</span><span className="tnum font-semibold">{Math.round(speed * 100)}%</span></div>
          <Progress value={speed} color={speed < 0.4 ? '#ef5a5a' : speed < 0.6 ? '#f0a12f' : undefined} />
          <div className="mt-2 text-[12px] text-muted">A slow computer makes pages load slower and lowers office work scores. Downloads from untrusted sites can install malware.</div>
        </div>
        <Row title="Malware" desc={g.computer.malware ? 'Something is using your processor in the background.' : 'No threats found.'}>
          <span className={`chip ${g.computer.malware ? '!bg-[#ef5a5a22] !text-[#ef5a5a]' : ''}`}>{g.computer.malware}%</span>
        </Row>
        <Row title="Clean up" desc={msg || 'Removes junk and some malware. Sweep Cleaner Pro removes everything.'}>
          <div className="flex gap-2">
            <button className="btn btn-sm" onClick={() => open('monitor')}>System Monitor</button>
            <button className="btn btn-primary btn-sm" onClick={() => {
              const deep = g.computer.installed.includes('cleaner');
              const r = act((s) => { const res = cleanComputer(s, deep); if (s.computer.malware === 0 && s.flags.gotMalware) s.flags.cleanedMalware = true; return res; });
              setMsg(r.message);
              sfx('good');
            }}><Sparkles size={13} /> Clean now</button>
          </div>
        </Row>
      </Group>
    </>
  );
}

function SavesSection() {
  const g = useGame((s) => s.game!);
  const lastSaved = useGame((s) => s.lastSaved);
  const saveError = useGame((s) => s.saveError);
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const doImport = async (json: string) => {
    try { await useGame.getState().importSave(json); setMsg('Imported. Log out to pick it on the login screen.'); return true; }
    catch (err) { setMsg((err as Error).message || 'That save could not be read.'); return false; }
  };
  const doCopy = async () => {
    const json = useGame.getState().exportSave();
    if (!json) return;
    try { await navigator.clipboard.writeText(json); setMsg('Save copied. Paste it into a text file to keep it, or use Paste on another browser.'); sfx('good'); }
    catch { setMsg('This browser blocked the clipboard. Use Export instead.'); }
  };
  const doExport = () => {
    const json = useGame.getState().exportSave();
    if (!json) return;
    const filename = `ladderbound-${g.character.name.replace(/\W+/g, '-').toLowerCase()}-day${g.time.day}.json`;
    const host = hostDownloads();
    if (host) {
      // inside a viewer that blocks plain downloads: it asks the player to confirm, then saves the file
      host.save({ filename, data: json }).then(
        () => { setMsg('Save exported.'); sfx('good'); },
        (e: { code?: string }) => setMsg(e?.code === 'declined' ? 'Export cancelled.' : e?.code === 'rate_limited' ? 'A save prompt is already open. Try again in a moment.' : 'Saving files is not available here. Use Copy instead.'),
      );
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg('Download started. If no file appears, use Copy instead.');
  };
  return (
    <>
      <Group>
        <Row title="Autosave" desc={saveError ? <span className="text-[#ef5a5a]">Last save failed: {saveError}</span> : lastSaved ? `Saved ${storagePersistent ? 'in this browser' : 'for this tab only'} ${Math.max(0, Math.round((Date.now() - lastSaved) / 1000))} seconds ago.` : 'Saves after every action and every game day.'}>
          <button className="btn btn-sm" onClick={async () => { await useGame.getState().save(); setMsg('Saved.'); sfx('good'); }}><Save size={13} /> Save now</button>
        </Row>
        {!storagePersistent && (
          <div className="rounded-lg border border-[#ef5a5a]/40 bg-[#ef5a5a]/10 p-3 text-[12.5px]">
            This browser blocks saving here, so this life only lasts until the tab closes. Use Copy or Export below to keep it.
          </div>
        )}
        <Row title="Export save" desc="Download this life as a file, or copy it as text, to back it up or move it to another browser.">
          <div className="flex gap-1.5">
            <button className="btn btn-sm" onClick={doExport}><Download size={13} /> Export</button>
            <button className="btn btn-sm" onClick={doCopy}><Copy size={13} /> Copy</button>
          </div>
        </Row>
        <Row title="Import save" desc="Load a .json save file or pasted save text. It is added as a new life on the login screen.">
          <>
            <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              await doImport(await f.text());
              e.target.value = '';
            }} />
            <div className="flex gap-1.5">
              <button className="btn btn-sm" onClick={() => fileRef.current?.click()}><Upload size={13} /> Import</button>
              <button className="btn btn-sm" onClick={() => { setPasted(''); setMsg(''); setPasting(true); }}><ClipboardPaste size={13} /> Paste</button>
            </div>
          </>
        </Row>
      </Group>
      {msg && <div className="text-[12.5px] text-accent">{msg}</div>}
      {pasting && (
        <Dialog title="Paste a save" onClose={() => setPasting(false)}>
          <div className="text-[12.5px] text-muted">Paste the text that Copy gave you.</div>
          {msg && <div className="mt-2 text-[12.5px] text-[#ef5a5a]">{msg}</div>}
          <textarea value={pasted} onChange={(e) => setPasted(e.target.value)} rows={7} className="input mt-2 h-auto w-full py-2 font-mono text-[11.5px]" placeholder='{"version": ...' aria-label="Save text" />
          <div className="mt-3 flex justify-end gap-2">
            <button className="btn btn-sm" onClick={() => setPasting(false)}>Cancel</button>
            <button className="btn btn-sm btn-primary" disabled={!pasted.trim()} onClick={async () => { if (await doImport(pasted.trim())) setPasting(false); }}>Import</button>
          </div>
        </Dialog>
      )}
      {g.difficulty === 'hardcore' && <div className="mt-2 text-[12px] text-muted">Hardcore lives keep one save only. Exporting is allowed, but importing creates a separate life.</div>}
    </>
  );
}

function AccessSection() {
  const { settings, set } = useSettings();
  return (
    <Group>
      <Row title="Reduce motion" desc="Turns off window animations and the overview zoom.">
        <Toggle on={settings.reduceMotion} onChange={(v) => set('reduceMotion', v)} />
      </Row>
      <Row title="Keyboard shortcuts" desc={<span>Alt+Space overview · Ctrl+Alt+←/→ workspaces · Ctrl+Alt+T terminal · Alt+W close window</span>}>
        <span className="chip">Always on</span>
      </Row>
    </Group>
  );
}

function AboutSection() {
  const g = useGame((s) => s.game!);
  return (
    <>
      <div className="mb-5 flex items-center gap-4">
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[#8b6cff] to-[#4a8bff] text-[28px] font-bold text-white">L</div>
        <div>
          <div className="text-[18px] font-semibold">Windoes 12 Home</div>
          <div className="text-[12.5px] text-muted">The desktop of Ladderbound, a career and money simulator.</div>
        </div>
      </div>
      <Group>
        <Row title="Owner">{g.character.name}</Row>
        <Row title="Device name">ladder</Row>
        <Row title="Days in this life">{g.time.day}</Row>
        <Row title="Seed" desc="The same seed always generates the same world."><span className="font-mono text-[12px]">{g.seed}</span></Row>
      </Group>
      <div className="text-[12px] text-muted">Every company, bank, website and person here is fictional. Casino games use play money only, with no purchases, prizes or cash-out.</div>
    </>
  );
}
