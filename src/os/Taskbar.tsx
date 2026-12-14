// Windoes 12 taskbar: Start, search, Task View, pinned and running apps, the system tray and the clock.
import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import { Pause, Play, Moon, Zap, Volume2, VolumeX, Bell, Save, LogOut, Heart, Smile, FastForward, X, Gamepad2, Sun, Search, ChevronRight, ChevronLeft, Power, Settings as Cog } from 'lucide-react';
import { useOS, TASKBAR_H } from '../store/os';
import { useGame, useG } from '../store/game';
import { appRegistry, appList, appAvailable } from '../apps/registry';
import { fmtDate, fmtTime, dateOf, money, daysToWeekEnd, shortMoney } from '../engine/calendar';
import { cashTotal } from '../engine/bank';
import { sleep, planSleep, setAlarm, sleepState } from '../engine/time';
import { MONTHS, WEEKDAYS, SLEEP } from '../config/economy';
import { JOB_BY_ID } from '../config/careers';
import { useNotifHistory } from './Toasts';
import { Avatar } from '../ui/common';
import { AppIcon } from '../ui/AppIcon';
import { Glossy } from '../ui/icons';
import { fileGlyph } from '../ui/fileGlyph';
import { sfx } from './sound';
import type { Speed } from '../engine/types';
import { listing, company, titleOf } from '../engine/jobs';
import { COURSE_BY_ID } from '../config/catalog';
import { unreadCount } from '../engine/mail';
import { useShallow } from 'zustand/react/shallow';
import { openFileById } from '../apps/files/openFile';
import { Flyout, FlyoutSection, Menu, MenuItem, MenuLabel, MenuSeparator, Tile, NOTE_ICON } from './shell';
import { useLive } from '../online/live';
import { ranked } from '../online/Standings';

/** Unread counts shown on taskbar and Start menu icons. */
export function useBadges() {
  return useGame(useShallow((s) => {
    const g = s.game;
    if (!g) return {} as Record<string, number>;
    const msgs = g.threads.reduce((t, x) => t + x.unread, 0);
    const goals = g.goals.filter((x) => x.done && !x.claimed).length;
    return { mail: unreadCount(g), messages: msgs, goals, resume: g.resumes.length === 0 ? 1 : 0 } as Record<string, number>;
  }));
}

/** What the player typed in the taskbar search box, shared with the Start menu. */
const useStartQuery = create<{ q: string; set: (q: string) => void }>((set) => ({ q: '', set: (q) => set({ q }) }));

export function Taskbar({ onLogout }: { onLogout: () => void }) {
  const os = useOS();
  const game = useGame((s) => s.game);
  const badges = useBadges();
  const q = useStartQuery();
  const [jump, setJump] = useState<{ app: string; x: number } | null>(null);
  const running = Array.from(new Set(os.wins.map((w) => w.app)));
  const pinned = os.pinned.filter((a) => appRegistry[a] && appAvailable(appRegistry[a], game));
  const items = [...pinned, ...running.filter((a) => !pinned.includes(a) && appRegistry[a])];
  const focusApp = os.wins.find((w) => w.id === os.focus && !w.min)?.app;
  const allHidden = os.wins.filter((w) => w.ws === os.ws).every((w) => w.min);

  const clickApp = (app: string) => {
    sfx('click');
    const wins = os.wins.filter((w) => w.app === app).sort((a, b) => b.z - a.z);
    if (!wins.length) {
      os.open(app);
      sfx('open');
      return;
    }
    const top = wins[0];
    if (os.focus === top.id && !top.min && top.ws === os.ws) {
      if (wins.length > 1) os.focusWin(wins[wins.length - 1].id);
      else os.minimize(top.id);
    } else os.focusWin(top.id);
  };

  const showDesktop = () => {
    const mine = os.wins.filter((w) => w.ws === os.ws);
    if (allHidden) mine.forEach((w) => os.focusWin(w.id));
    else mine.forEach((w) => os.minimize(w.id));
  };

  return (
    <>
      <div
        className="glass absolute inset-x-0 bottom-0 z-[9000] flex items-stretch"
        style={{ height: TASKBAR_H, background: 'var(--taskbar)', color: 'var(--taskbar-fg)', borderTop: '1px solid color-mix(in srgb, var(--taskbar-fg) 14%, transparent)' }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* start + search + task view */}
        <button
          aria-label="Start"
          title="Start"
          data-tb="start"
          onClick={() => { os.setPopover('start'); sfx('click'); }}
          className={`tb-btn w-[50px] justify-center ${os.popover === 'start' ? 'tb-on' : ''}`}
        >
          <Glossy name="start" size={28} />
        </button>
        <div className="flex items-center px-1">
          <label className="flex h-[32px] w-[220px] items-center gap-2 rounded-[4px] border px-2.5 text-[12px]" style={{ background: 'color-mix(in srgb, var(--taskbar-fg) 9%, transparent)', borderColor: 'color-mix(in srgb, var(--taskbar-fg) 16%, transparent)' }}>
            <Search size={14} className="opacity-70" />
            <input
              value={q.q}
              onChange={(e) => { q.set(e.target.value); if (os.popover !== 'start') os.setPopover('start'); }}
              onFocus={() => { if (os.popover !== 'start') os.setPopover('start'); }}
              placeholder="Type here to search"
              aria-label="Search apps and files"
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[color:color-mix(in_srgb,var(--taskbar-fg)_60%,transparent)]"
            />
          </label>
        </div>
        <button aria-label="Task View" title="Task View (Alt+Space)" onClick={() => { os.toggleOverview(); sfx('click'); }} className={`tb-btn w-[44px] justify-center ${os.overview ? 'tb-on' : ''}`}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="4" width="11" height="9" rx="1.2" /><path d="M6 16h11V7" /></svg>
        </button>
        <div className="mx-1 my-2.5 w-px" style={{ background: 'color-mix(in srgb, var(--taskbar-fg) 18%, transparent)' }} />

        {/* apps */}
        <div className="flex min-w-0 flex-1 items-stretch overflow-hidden">
          {items.map((id) => {
            const a = appRegistry[id];
            const count = os.wins.filter((w) => w.app === id).length;
            const active = focusApp === id;
            return (
              <button
                key={id}
                data-dock={id}
                aria-label={a.name}
                title={count ? `${a.name} · ${count} window${count > 1 ? 's' : ''}` : a.name}
                onClick={() => clickApp(id)}
                onContextMenu={(e) => { e.preventDefault(); setJump({ app: id, x: (e.currentTarget as HTMLElement).getBoundingClientRect().left }); }}
                className={`tb-btn relative w-[50px] justify-center ${active ? 'tb-on' : ''}`}
              >
                <AppIcon glyph={a.glyph} size={28} badge={badges[id]} />
                {count > 0 && (
                  <span className="absolute bottom-[2px] left-1/2 h-[3px] -translate-x-1/2 rounded-full transition-all" style={{ width: active ? 20 : 7, background: active ? 'var(--accent)' : 'color-mix(in srgb, var(--taskbar-fg) 60%, transparent)' }} />
                )}
              </button>
            );
          })}
        </div>

        {/* tray */}
        <MatchChip />
        <SpeedControl />
        <SleepButton />
        <button className={`tb-btn gap-3 px-2.5 ${os.popover === 'quick' ? 'tb-on' : ''}`} onClick={() => os.setPopover('quick')} title="Energy, money and quick settings">
          <Tray />
        </button>
        <Clock />
        <button aria-label="Show desktop" title="Show desktop" onClick={showDesktop} className="w-[7px] border-l hover:bg-[color-mix(in_srgb,var(--taskbar-fg)_16%,transparent)]" style={{ borderColor: 'color-mix(in srgb, var(--taskbar-fg) 22%, transparent)' }} />
      </div>
      {os.popover === 'start' && <StartMenu onLogout={onLogout} />}
      {os.popover === 'calendar' && <CalendarPopover />}
      {os.popover === 'quick' && <QuickSettings onLogout={onLogout} />}
      {jump && <JumpList app={jump.app} x={jump.x} onClose={() => setJump(null)} />}
    </>
  );
}

/** In an online match: your place on the shared day, and unread chat. Opens the match page. */
function MatchChip() {
  const online = useG((g) => g.online ?? null);
  const live = useLive();
  const open = useOS((s) => s.open);
  if (!online) return null;
  const rows = live.view ? ranked(live.view) : [];
  const place = rows.findIndex((p) => p.id === online.playerId) + 1;
  const down = live.status === 'offline' || live.status === 'lost';
  const label = down ? 'Offline' : place ? `#${place} of ${rows.length}` : 'Match';
  return (
    <button
      className="tb-btn gap-1.5 px-2"
      title={down ? `Online match ${online.code}: ${live.error ?? 'not connected'}` : `Online match ${online.code}: you are ${label} on day ${live.view?.commonDay ?? 1}`}
      onClick={() => { open('browser', 'ladderleague.live/match'); sfx('click'); }}
    >
      <Glossy name="goals" size={18} />
      <span className={`text-[11.5px] font-bold tnum ${down ? 'opacity-60' : ''}`}>{label}</span>
      {live.unread > 0 && <span className="rounded-full bg-[#e5484d] px-1.5 text-[9.5px] font-bold text-white">{live.unread}</span>}
    </button>
  );
}

function SpeedControl() {
  const speed = useOS((s) => s.speed);
  const setSpeed = useOS((s) => s.setSpeed);
  return (
    <div className="flex items-center px-1">
      <div className="flex h-[28px] items-center overflow-hidden rounded-[4px] border" style={{ borderColor: 'color-mix(in srgb, var(--taskbar-fg) 18%, transparent)' }}>
        {([0, 1, 2, 4] as Speed[]).map((sp) => (
          <button
            key={sp}
            title={sp === 0 ? 'Pause' : `${sp}× speed`}
            aria-label={sp === 0 ? 'Pause' : `${sp}× speed`}
            onClick={() => { setSpeed(sp); sfx('click'); }}
            className="flex h-full min-w-[28px] items-center justify-center px-1.5 text-[10.5px] font-bold transition"
            style={speed === sp ? { background: 'var(--accent)', color: 'var(--accent-fg)' } : undefined}
          >
            {sp === 0 ? <Pause size={11} fill="currentColor" /> : sp === 1 ? <Play size={10} fill="currentColor" /> : sp === 2 ? '2×' : <FastForward size={12} fill="currentColor" />}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Energy reads like a battery, money like the network indicator: the two numbers the player checks most. */
function Tray() {
  const energy = useG((g) => g.energy);
  const cash = useG((g) => cashTotal(g));
  const sound = useG((g) => g.settings.sound);
  const c = energy > 60 ? '#3ddc84' : energy > 25 ? '#f0a33a' : '#ef4f5f';
  return (
    <>
      <span className="flex items-center gap-1.5 text-[11.5px] tnum" title={`Energy ${energy} of 100`}>
        <svg width="22" height="12" viewBox="0 0 22 12" aria-hidden>
          <rect x="0.6" y="0.6" width="18.8" height="10.8" rx="2" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.85" />
          <rect x="19.8" y="3.5" width="2" height="5" rx="0.8" fill="currentColor" opacity="0.85" />
          <rect x="2.2" y="2.2" width={Math.max(0.8, 15.6 * (energy / 100))} height="7.6" rx="1" fill={c} />
        </svg>
        {energy}
      </span>
      <span className={`text-[11.5px] tnum ${cash < 0 ? 'text-[#ff7b7b]' : ''}`} title="Bank balance">{shortMoney(cash)}</span>
      <svg width="16" height="14" viewBox="0 0 16 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-label="Connected" opacity="0.9">
        <path d="M1.5 5a9.5 9.5 0 0 1 13 0M4 7.6a6 6 0 0 1 8 0M6.4 10.2a2.6 2.6 0 0 1 3.2 0" />
      </svg>
      {sound ? <Volume2 size={15} className="opacity-90" /> : <VolumeX size={15} className="opacity-90" />}
    </>
  );
}

function Clock() {
  const os = useOS();
  const day = useG((g) => g.time.day);
  const minute = useG((g) => g.time.minute);
  const clock24 = useG((g) => g.settings.clock24);
  const unseen = useNotifHistory((s) => s.unseen);
  const d = dateOf(minute >= 24 * 60 ? day + 1 : day);
  return (
    <button onClick={() => os.setPopover('calendar')} className={`tb-btn relative flex-col justify-center px-3 leading-tight ${os.popover === 'calendar' ? 'tb-on' : ''}`} title={`${WEEKDAYS[d.weekday]}day ${fmtDate(day)} · Notifications`}>
      <span className="text-[11.5px] tnum">{fmtTime(minute, clock24)}</span>
      <span className="text-[11px] tnum opacity-85">{d.dom} {MONTHS[d.month].slice(0, 3)}, Y{d.year}</span>
      {os.speed === 0 && <span className="absolute -top-[1px] left-1/2 -translate-x-1/2 rounded-b-[3px] bg-[#f0a33a] px-1 text-[8.5px] font-bold text-black">PAUSED</span>}
      {unseen > 0 && <span className="absolute right-1 top-1.5 flex h-[14px] min-w-[14px] items-center justify-center rounded-full bg-accent px-[3px] text-[9px] font-bold text-accentfg">{unseen > 9 ? '9+' : unseen}</span>}
    </button>
  );
}

function JumpList({ app, x, onClose }: { app: string; x: number; onClose: () => void }) {
  const os = useOS();
  const a = appRegistry[app];
  const wins = os.wins.filter((w) => w.app === app);
  const run = (fn: () => void) => () => { fn(); onClose(); };
  return (
    <>
      <div className="fixed inset-0 z-[9590]" onMouseDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <Menu style={{ left: Math.max(8, Math.min(window.innerWidth - 250, x - 90)), bottom: TASKBAR_H + 4 }}>
        {wins.length > 0 && <MenuLabel>Open windows</MenuLabel>}
        {wins.map((w) => <MenuItem key={w.id} icon={a.glyph} onClick={run(() => os.focusWin(w.id))}>{w.title}{w.ws !== os.ws ? ` (desktop ${w.ws + 1})` : ''}</MenuItem>)}
        {wins.length > 0 && <MenuSeparator />}
        <MenuItem icon={a.glyph} onClick={run(() => os.open(app, undefined, a.single ? undefined : { single: false }))}>{a.single && wins.length ? a.name : `New ${a.name} window`}</MenuItem>
        <MenuItem onClick={run(() => os.pin(app, !os.pinned.includes(app)))}>{os.pinned.includes(app) ? 'Unpin from taskbar' : 'Pin to taskbar'}</MenuItem>
        {wins.length > 0 && <MenuItem icon={<X size={14} />} onClick={run(() => wins.forEach((w) => os.close(w.id)))}>{wins.length > 1 ? 'Close all windows' : 'Close window'}</MenuItem>}
      </Menu>
    </>
  );
}

// ---------------------------------------------------------------- Start menu
const START_PINNED = ['browser', 'mail', 'files', 'work', 'resume', 'goals', 'messages', 'calendar', 'settings', 'software', 'terminal', 'notes', 'calculator', 'photos', 'music', 'spreadsheet', 'company', 'sitesmith', 'ledgerpro', 'canvas', 'forge', 'cleaner', 'monitor', 'help'];

function StartMenu({ onLogout }: { onLogout: () => void }) {
  const os = useOS();
  const g = useGame((s) => s.game)!;
  const save = useGame((s) => s.save);
  const act = useGame((s) => s.act);
  const { q, set } = useStartQuery();
  const [all, setAll] = useState(false);
  const [power, setPower] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const badges = useBadges();
  const job = g.job ? JOB_BY_ID[g.job.titleId] : null;
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => () => set(''), [set]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && os.setPopover(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [os]);

  const apps = appList.filter((a) => !a.hidden && appAvailable(a, g));
  const pinned = START_PINNED.map((id) => apps.find((a) => a.id === id)).filter((a): a is (typeof apps)[number] => !!a);
  const recent = g.files.filter((f) => f.kind !== 'folder' && f.parent !== 'trash' && !f.name.startsWith('.')).sort((a, b) => b.created - a.created).slice(0, 6);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return null;
    return {
      apps: apps.filter((a) => a.name.toLowerCase().includes(t) || a.keywords?.includes(t) || a.desc.toLowerCase().includes(t)),
      files: g.files.filter((f) => f.kind !== 'folder' && f.parent !== 'trash' && !f.name.startsWith('.') && f.name.toLowerCase().includes(t)).slice(0, 8),
    };
  }, [q, apps, g.files]);

  const launch = (id: string, arg?: string) => {
    os.setPopover(null);
    os.open(id, arg);
    sfx('open');
  };
  const openFile = (id: string) => {
    os.setPopover(null);
    openFileById(id);
  };

  return (
    <>
      <div className="fixed inset-0 z-[9590]" onMouseDown={() => os.setPopover(null)} />
      <Flyout className="anim-flyout absolute left-1 z-[9600] w-[620px]" style={{ bottom: TASKBAR_H + 4, height: Math.min(640, window.innerHeight - TASKBAR_H - 16) }}>
        <div className="px-6 pb-3 pt-5">
          <label className="flex h-[34px] items-center gap-2 rounded-[4px] border border-[var(--input-border)] bg-[var(--input-bg)] px-3 shadow-[inset_0_1px_2px_rgba(0,0,0,0.07)]">
            <Search size={15} className="text-muted" />
            <input ref={input} value={q} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && results?.apps[0]) launch(results.apps[0].id); }} placeholder="Search for apps and files" className="min-w-0 flex-1 bg-transparent text-[12.5px] outline-none" aria-label="Search" />
          </label>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6">
          {results ? (
            <>
              <div className="mb-1 text-[12px] font-bold">Apps</div>
              {results.apps.length === 0 && <div className="py-2 text-[12px] text-muted">No apps match “{q}”.</div>}
              {results.apps.map((a) => (
                <button key={a.id} className="flex w-full items-center gap-3 rounded-[4px] px-2 py-1.5 text-left hover:bg-hover" onClick={() => launch(a.id)}>
                  <AppIcon glyph={a.glyph} size={28} />
                  <span className="min-w-0"><span className="block text-[12.5px]">{a.name}</span><span className="block truncate text-[11px] text-muted">{a.desc}</span></span>
                </button>
              ))}
              <div className="mb-1 mt-4 text-[12px] font-bold">Documents</div>
              {results.files.length === 0 && <div className="py-2 text-[12px] text-muted">No files match “{q}”.</div>}
              {results.files.map((f) => (
                <button key={f.id} className="flex w-full items-center gap-3 rounded-[4px] px-2 py-1.5 text-left hover:bg-hover" onClick={() => openFile(f.id)}>
                  <Glossy name={fileGlyph(f)} size={26} />
                  <span className="truncate text-[12.5px]">{f.name}</span>
                </button>
              ))}
            </>
          ) : all ? (
            <>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-[12.5px] font-bold">All apps</div>
                <button className="btn btn-sm" onClick={() => setAll(false)}><ChevronLeft size={13} /> Back</button>
              </div>
              {[...apps].sort((a, b) => a.name.localeCompare(b.name)).map((a, i, arr) => (
                <div key={a.id}>
                  {(i === 0 || arr[i - 1].name[0] !== a.name[0]) && <div className="mt-2 px-2 pb-0.5 text-[11px] font-bold text-accent">{a.name[0]}</div>}
                  <button className="flex w-full items-center gap-3 rounded-[4px] px-2 py-1 text-left hover:bg-hover" onClick={() => launch(a.id)}>
                    <AppIcon glyph={a.glyph} size={24} badge={badges[a.id]} />
                    <span className="text-[12.5px]">{a.name}</span>
                  </button>
                </div>
              ))}
            </>
          ) : (
            <>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-[12.5px] font-bold">Pinned</div>
                <button className="btn btn-sm" onClick={() => setAll(true)}>All apps <ChevronRight size={13} /></button>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {pinned.map((a) => (
                  <button key={a.id} onClick={() => launch(a.id)} className="flex flex-col items-center gap-1.5 rounded-[4px] px-1 py-2.5 hover:bg-hover" title={a.desc}>
                    <AppIcon glyph={a.glyph} size={36} badge={badges[a.id]} />
                    <span className="w-full truncate text-center text-[11px]">{a.name}</span>
                  </button>
                ))}
              </div>
              <div className="mb-1 mt-4 text-[12.5px] font-bold">Recommended</div>
              <div className="grid grid-cols-2 gap-x-2 pb-4">
                {recent.map((f) => (
                  <button key={f.id} className="flex items-center gap-3 rounded-[4px] px-2 py-1.5 text-left hover:bg-hover" onClick={() => openFile(f.id)}>
                    <Glossy name={fileGlyph(f)} size={28} />
                    <span className="min-w-0"><span className="block truncate text-[12px]">{f.name}</span><span className="block text-[10.5px] text-muted">{fmtDate(f.created)}</span></span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="relative flex items-center justify-between border-t border-line px-6 py-2.5" style={{ background: 'var(--win-head)' }}>
          <button className="flex items-center gap-2.5 rounded-[4px] px-2 py-1 hover:bg-hover" onClick={() => launch('goals')} title="Goals & Profile">
            <Avatar name={g.character.name} size={30} />
            <span className="text-left leading-tight"><span className="block text-[12px]">{g.character.name}</span><span className="block text-[10.5px] text-muted">{job ? job.title : g.businesses.length ? `Founder, ${g.businesses[0].name}` : 'Looking for work'}</span></span>
          </button>
          <div className="flex items-center gap-1">
            <button className="btn btn-ghost !h-8 !px-2" title="Control Panel" aria-label="Control Panel" onClick={() => launch('settings')}><Glossy name="settings" size={20} /></button>
            <button className="btn !h-8 gap-1.5 !px-2.5" title="Power" aria-label="Power" onClick={() => setPower((v) => !v)}><Glossy name="power" size={16} /> <span className="text-[11.5px]">Shut down</span> <ChevronRight size={12} className="-rotate-90" /></button>
          </div>
          {power && (
            <Menu className="!w-52" style={{ bottom: 46, right: 20 }}>
              <MenuItem icon="save" onClick={async () => { await save(); setPower(false); sfx('good'); }}>Save now</MenuItem>
              <MenuItem icon="moon" onClick={() => { setPower(false); os.setPopover(null); window.dispatchEvent(new Event('ladder:bedtime')); }}>Go to bed…</MenuItem>
              <MenuSeparator />
              <MenuItem icon="power" onClick={() => { os.setPopover(null); onLogout(); }}>Sign out</MenuItem>
            </Menu>
          )}
        </div>
      </Flyout>
    </>
  );
}

function SleepButton() {
  const act = useGame((s) => s.act);
  const [open, setOpen] = useState(false);
  const minute = useG((g) => g.time.minute);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('ladder:bedtime', show);
    return () => window.removeEventListener('ladder:bedtime', show);
  }, []);
  return (
    <div className="relative">
      <button title="Go to bed (end the day)" onClick={() => setOpen((v) => !v)} className={`tb-btn gap-1.5 px-2.5 ${open ? 'tb-on' : ''}`}>
        <Moon size={14} />
        <span className="text-[11.5px]">{minute >= 22 * 60 ? 'Bedtime' : 'Sleep'}</span>
      </button>
      {open && <BedtimeFlyout onClose={() => setOpen(false)} onSleep={() => { setOpen(false); act((s) => sleep(s)); sfx('open'); }} />}
    </div>
  );
}

/** Going to bed is a choice with a cost: the panel shows what tonight's sleep will do before you commit. */
function BedtimeFlyout({ onClose, onSleep }: { onClose: () => void; onSleep: () => void }) {
  const act = useGame((s) => s.act);
  const g = useG((x) => x);
  const p = planSleep(g);
  const debt0 = sleepState(g).debt;
  const hh = Math.floor(p.hours);
  const mm = Math.round((p.hours - hh) * 60);
  const tone = p.kind === 'ideal' ? '#2fb873' : p.kind === 'long' || p.kind === 'short' ? '#f0a33a' : '#ef4f5f';
  const label = { ideal: 'A good night', short: 'A short night', exhausted: 'Far too little sleep', long: 'More than you need', overslept: 'Way too much sleep' }[p.kind];
  return (
    <Flyout title="Go to bed" icon="moon" className="anim-flyout absolute bottom-[44px] right-0 z-[9600] w-[330px]">
      <div className="space-y-3 p-3 text-[12px]">
        <div className="flex items-center gap-3">
          <Glossy name="moon" size={34} />
          <div className="flex-1">
            <div className="text-[13px] font-bold" style={{ color: tone }}>{label}</div>
            <div className="text-muted">{hh}h{mm ? ` ${String(mm).padStart(2, '0')}m` : ''} in bed · up at {fmtTime(p.wake)}{p.wake > p.alarm ? ' (late)' : ''}</div>
          </div>
          <div className="text-right"><div className="text-[20px] font-bold tnum" style={{ color: p.energy >= 85 ? '#2fb873' : p.energy >= 60 ? '#f0a33a' : '#ef4f5f' }}>{p.energy}</div><div className="text-[10.5px] text-muted">energy</div></div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted">Alarm</span>
          <select className="input !h-7 !w-auto !py-0 text-[12px]" value={p.alarm} onChange={(e) => act((s) => setAlarm(s, Number(e.target.value)), { quiet: true })}>
            {SLEEP.alarms.map((a) => <option key={a} value={a}>{fmtTime(a)}</option>)}
          </select>
          <span className="ml-auto text-muted">Sleep debt {debt0}h → <b className={p.debt > debt0 ? 'text-danger' : p.debt < debt0 ? 'text-success' : ''}>{p.debt}h</b></span>
        </div>
        {p.warnings.length > 0 && <ul className="space-y-1">{p.warnings.map((w) => <li key={w} className="flex gap-1.5"><span style={{ color: tone }}>•</span>{w}</li>)}</ul>}
        <div className="rounded-[3px] bg-surface2 px-2.5 py-2 text-[11px] leading-relaxed text-muted">7 to 9 hours is ideal. Going to bed early wastes the evening and leaves you groggy; staying up late builds sleep debt. At 02:00 you pass out wherever you are.</div>
      </div>
      <div className="flex justify-end gap-2 border-t border-line bg-surface px-3 py-2">
        <button className="btn btn-sm" onClick={onClose}>Not yet</button>
        <button className="btn btn-primary btn-sm" onClick={onSleep}>Sleep now</button>
      </div>
    </Flyout>
  );
}

function Popover({ children, align, width, title, icon, right, footer }: { children: React.ReactNode; align: 'center' | 'right' | 'left'; width: number; title?: string; icon?: string; right?: React.ReactNode; footer?: React.ReactNode }) {
  const setPopover = useOS((s) => s.setPopover);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPopover(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setPopover]);
  const pos = align === 'center' ? { left: '50%', transform: 'translateX(-50%)' } : align === 'right' ? { right: 4 } : { left: 4 };
  return (
    <>
      <div className="fixed inset-0 z-[9590]" onMouseDown={() => setPopover(null)} />
      <Flyout title={title} icon={icon} right={right} footer={footer} className="anim-flyout absolute z-[9600]" style={{ width, bottom: TASKBAR_H + 4, ...pos }}>
        {children}
      </Flyout>
    </>
  );
}


function CalendarPopover() {
  const g = useGame((s) => s.game)!;
  const { items, clear, remove } = useNotifHistory();
  const os = useOS();
  const d = dateOf(g.time.day);
  const firstOfMonth = g.time.day - (d.dom - 1);
  const firstWeekday = dateOf(firstOfMonth).weekday;
  const events = upcomingEvents(g);
  useEffect(() => { useNotifHistory.getState().markSeen(); }, []);
  return (
    <Popover align="right" width={700} title={`${WEEKDAYS[d.weekday]}day, ${d.dom} ${MONTHS[d.month]}, Year ${d.year}`} icon="calendar" right={<span className="text-[11px] text-muted">{d.seasonName} · day {g.time.day}</span>}>
      <div className="flex">
        <div className="flex w-[330px] flex-col border-r border-line">
          <div className="flex h-[34px] items-center justify-between border-b border-line bg-surface px-3">
            <div className="flex items-center gap-2 text-[12px] font-bold"><Glossy name="messages" size={16} /> Notifications</div>
            {items.length > 0 && <button className="btn btn-sm" onClick={clear}>Clear all</button>}
          </div>
          <div className="max-h-[380px] min-h-[220px] flex-1 overflow-y-auto">
            {items.length === 0 && <div className="flex flex-col items-center gap-2 py-16 text-center text-[12px] text-muted"><Glossy name="messages" size={36} style={{ opacity: 0.55 }} />No new notifications</div>}
            {items.slice().reverse().map((n) => (
              <div key={n.id} className="group relative flex cursor-default gap-2.5 border-b border-line px-3 py-2 hover:bg-hover" onClick={() => { if (n.app) { os.open(n.app, n.arg); os.setPopover(null); } }}>
                <Glossy name={n.kind === 'bad' || n.kind === 'good' ? NOTE_ICON[n.kind] : (n.app && appRegistry[n.app]?.glyph) || NOTE_ICON[n.kind] || 'info'} size={22} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[12px] font-bold"><span className="truncate">{n.title}</span><span className="shrink-0 text-[10.5px] font-normal text-muted">{fmtDate(n.day)} {fmtTime(n.minute)}</span></div>
                  <div className="text-[11.5px] leading-snug text-muted">{n.body}</div>
                </div>
                <button className="absolute right-1 top-1 hidden p-0.5 text-muted hover:bg-surface2 group-hover:block" style={{ borderRadius: 2 }} onClick={(e) => { e.stopPropagation(); remove(n.id); }} aria-label="Dismiss"><X size={12} /></button>
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1 p-3">
          <div className="flex items-center justify-between">
            <div className="text-[13px] font-bold">{MONTHS[d.month]} Year {d.year}</div>
            <button className="btn btn-sm" onClick={() => { os.open('calendar'); os.setPopover(null); }}>Open Calendar</button>
          </div>
          <div className="mt-2 grid grid-cols-7 border-l border-t border-line text-center text-[11px]">
            {WEEKDAYS.map((w) => <div key={w} className="border-b border-r border-line bg-surface py-1 font-bold text-muted">{w.slice(0, 2)}</div>)}
            {Array.from({ length: firstWeekday }, (_, i) => <div key={'e' + i} className="border-b border-r border-line" />)}
            {Array.from({ length: 30 }, (_, i) => {
              const dd = firstOfMonth + i;
              const isToday = dd === g.time.day;
              const isPay = (dd - 1) % 7 === 6;
              const hasEvent = events.some((e) => e.day === dd);
              return (
                <div key={i} className={`relative flex h-[30px] items-start justify-end border-b border-r border-line px-1 pt-0.5 tnum ${isToday ? 'bg-accent font-bold text-accentfg' : dd < g.time.day ? 'text-muted' : 'hover:bg-hover'}`}>
                  {i + 1}
                  {(isPay || hasEvent) && !isToday && <span className="absolute bottom-1 left-1 h-[5px] w-[5px]" style={{ background: hasEvent ? 'var(--accent)' : '#2fb873' }} />}
                </div>
              );
            })}
          </div>
          <div className="mt-3 text-[10.5px] font-bold uppercase tracking-wide text-muted">Coming up</div>
          <div className="mt-1 border border-line" style={{ borderRadius: 3 }}>
            {events.slice(0, 5).map((e, i) => (
              <div key={i} className={`flex items-center gap-2 px-2.5 py-1.5 text-[11.5px] ${i ? 'border-t border-line' : ''}`}>
                <span className="h-[10px] w-[3px] shrink-0" style={{ background: e.color }} />
                <span className="flex-1 truncate">{e.text}</span>
                <span className="shrink-0 text-muted">{e.day === g.time.day ? 'Today' : e.day === g.time.day + 1 ? 'Tomorrow' : fmtDate(e.day)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Popover>
  );
}

export function upcomingEvents(g: import('../engine/types').GameState) {
  const ev: { day: number; minute?: number; text: string; color: string; app?: string; arg?: string }[] = [];
  const weekEnd = g.time.day + daysToWeekEnd(g.time.day) - 1;
  ev.push({ day: weekEnd, text: g.job ? 'Payday + rent and bills' : 'Rent and bills due', color: '#2fb873' });
  for (const iv of g.interviews.filter((i) => i.status === 'scheduled')) {
    const l = listing(g, iv.listingId);
    if (l) ev.push({ day: iv.day, minute: iv.minute, text: `Interview ${fmtTime(iv.minute)}: ${titleOf(l.titleId).title}, ${company(g, l.companyId).name}`, color: '#4a8bff', app: 'interview', arg: iv.id });
  }
  for (const o of g.offers.filter((x) => x.status === 'open')) ev.push({ day: o.expiresDay, text: 'Job offer expires', color: '#f0a33a', app: 'mail' });
  for (const e of g.enrollments.filter((x) => !x.completed)) {
    const c = COURSE_BY_ID[e.courseId];
    if (c) ev.push({ day: e.startedDay + c.minDays, text: `${c.title}: ${c.exam ? 'exam opens' : 'earliest finish'}`, color: '#c074ff' });
  }
  for (const c of g.contracts.filter((x) => x.status === 'active')) ev.push({ day: c.deadlineDay, text: `Contract due: ${c.title}`, color: '#ef4f5f' });
  if (g.flags.taxDue) {
    const t = JSON.parse(String(g.flags.taxDue));
    ev.push({ day: t.deadline, text: 'Tax filing deadline', color: '#ef4f5f' });
  }
  const seasonEnd = g.time.day + (90 - ((g.time.day - 1) % 90)) - 1;
  ev.push({ day: seasonEnd, text: 'Season ends: promotion round', color: '#8b6cff' });
  return ev.filter((e) => e.day >= g.time.day).sort((a, b) => a.day - b.day || (a.minute ?? 0) - (b.minute ?? 0));
}

function QuickSettings({ onLogout }: { onLogout: () => void }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const save = useGame((s) => s.save);
  const lastSaved = useGame((s) => s.lastSaved);
  const os = useOS();
  const job = g.job ? JOB_BY_ID[g.job.titleId] : null;
  const dark = !['daylight', 'gold'].includes(g.settings.theme);
  const cash = cashTotal(g);
  const go = (app: string, arg?: string) => { os.open(app, arg); os.setPopover(null); };
  return (
    <Popover
      align="right"
      width={360}
      title="Quick settings"
      icon="settings"
      right={<button className="btn btn-ghost btn-sm !h-5 !px-1.5 text-[11px]" onClick={() => go('settings')}>All settings</button>}
      footer={<><span>{lastSaved ? `Saved ${Math.max(0, Math.round((Date.now() - lastSaved) / 1000))}s ago` : 'Not saved yet'}</span><span>Windoes 12</span></>}
    >
      <FlyoutSection>
        <button className="flex w-full items-center gap-3 p-1 text-left hover:bg-hover" style={{ borderRadius: 3 }} onClick={() => go('goals')}>
          <Avatar name={g.character.name} size={40} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold">{g.character.name}</div>
            <div className="truncate text-[11.5px] text-muted">{job ? job.title : g.businesses.length ? `Founder, ${g.businesses[0].name}` : 'Looking for work'}</div>
          </div>
          <div className="text-right">
            <div className="text-[10.5px] text-muted">Bank balance</div>
            <div className={`text-[14px] font-bold tnum ${cash < 0 ? 'text-danger' : ''}`}>{money(cash)}</div>
          </div>
        </button>
      </FlyoutSection>
      <FlyoutSection label="Status">
        <div className="space-y-2">
          <Meter icon="bolt" label="Energy" value={g.energy} color={g.energy > 60 ? '#2fb873' : g.energy > 25 ? '#f0a33a' : '#ef4f5f'} />
          <Meter icon="caregiver" label="Health" value={Math.round(g.character.health)} color="#ef5a7e" />
          <Meter icon="relaxed" label="Happiness" value={Math.round(g.character.happiness)} color="#f0a12f" />
        </div>
      </FlyoutSection>
      <FlyoutSection label="Settings">
        <div className="grid grid-cols-4 gap-1.5">
          <Tile on={g.settings.sound} icon="sound" label="Sound" sub={g.settings.sound ? 'On' : 'Muted'} onClick={() => act((s) => { s.settings.sound = !s.settings.sound; }, { quiet: true })} />
          <Tile on={dark} icon="moon" label="Dark mode" sub={dark ? 'On' : 'Off'} onClick={() => act((s) => { s.settings.theme = dark ? 'daylight' : 'graphite'; }, { quiet: true })} />
          <Tile on={!g.settings.hideGambling} icon="gamepad" label="Casinos" sub={g.settings.hideGambling ? 'Hidden' : 'Shown'} onClick={() => act((s) => { s.settings.hideGambling = !s.settings.hideGambling; }, { quiet: true })} />
          <Tile on={sleepState(g).debt >= 3} icon="clock" label="Alarm" sub={`${fmtTime(sleepState(g).alarm)}${sleepState(g).debt ? ` · owe ${sleepState(g).debt}h` : ''}`} onClick={() => act((s) => { const a = SLEEP.alarms; setAlarm(s, a[(a.indexOf(sleepState(s).alarm) + 1) % a.length]); }, { quiet: true })} />
          <Tile icon="save" label="Save now" onClick={() => { save(); sfx('good'); }} />
          <Tile icon="appearance" label="Personalise" onClick={() => go('settings', 'appearance')} />
          <Tile icon="monitor" label="Task Manager" onClick={() => go('monitor')} />
          <Tile icon="power" label="Sign out" onClick={() => { os.setPopover(null); onLogout(); }} />
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          <Glossy name="sound" size={18} />
          <input type="range" aria-label="Volume" min={0} max={1} step={0.05} value={g.settings.volume} onChange={(e) => act((s) => { s.settings.volume = Number(e.target.value); }, { quiet: true })} className="flex-1 accent-[var(--accent)]" />
          <span className="w-8 text-right text-[11px] tnum text-muted">{Math.round(g.settings.volume * 100)}</span>
        </div>
      </FlyoutSection>
    </Popover>
  );
}

function Meter({ icon, label, value, color }: { icon: string; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2 text-[11.5px]">
      <Glossy name={icon} size={16} />
      <span className="w-[68px]">{label}</span>
      <div className="progress flex-1 !h-[10px]"><div style={{ width: `${value}%`, background: `linear-gradient(color-mix(in srgb, ${color} 70%, white 30%), ${color})` }} /></div>
      <span className="w-7 text-right font-bold tnum">{value}</span>
    </div>
  );
}
