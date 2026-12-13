import { useEffect, useState } from 'react';
import { Pause, Play, Moon, Zap, Wallet, Volume2, VolumeX, Wifi, Power, ChevronDown, Bell, Save, Settings as Cog, LogOut, Heart, Smile, FastForward, X, Gamepad2, Sun } from 'lucide-react';
import { useOS } from '../store/os';
import { useGame, useG } from '../store/game';
import { appRegistry } from '../apps/registry';
import { fmtDate, fmtTime, dateOf, money, daysToWeekEnd, shortMoney } from '../engine/calendar';
import { cashTotal } from '../engine/bank';
import { sleep, canSleep } from '../engine/time';
import { MONTHS, WEEKDAYS } from '../config/economy';
import { JOB_BY_ID } from '../config/careers';
import { useNotifHistory } from './Toasts';
import { Avatar, Toggle } from '../ui/common';
import { sfx } from './sound';
import type { Speed } from '../engine/types';
import { listing, company, titleOf } from '../engine/jobs';
import { COURSE_BY_ID } from '../config/catalog';

export function TopPanel({ onLogout }: { onLogout: () => void }) {
  const os = useOS();
  const day = useG((g) => g.time.day);
  const minute = useG((g) => g.time.minute);
  const energy = useG((g) => g.energy);
  const cash = useG((g) => cashTotal(g));
  const clock24 = useG((g) => g.settings.clock24);
  const focusWin = os.wins.find((w) => w.id === os.focus);
  const focusApp = focusWin ? appRegistry[focusWin.app] : null;
  const unseen = useNotifHistory((s) => s.unseen);
  const eColor = energy > 60 ? '#3ddc84' : energy > 25 ? '#f0a33a' : '#ef4f5f';

  return (
    <div className="glass absolute inset-x-0 top-0 z-[9000] flex h-[34px] items-center px-1.5 text-[13px] font-medium" style={{ background: 'var(--panel)', color: 'var(--panel-fg)' }}>
      {/* left */}
      <div className="flex flex-1 items-center gap-1">
        <button onClick={() => { os.toggleOverview(); sfx('click'); }} className={`flex h-[26px] items-center gap-2 rounded-full px-3 transition hover:bg-white/10 ${os.overview ? 'bg-white/15' : ''}`} aria-label="Activities">
          <span className="text-[13px] font-semibold">Activities</span>
          <span className="flex items-center gap-1">
            {Array.from({ length: os.wsCount }, (_, i) => (
              <span key={i} className="rounded-full transition-all" style={{ width: i === os.ws ? 16 : 6, height: 6, background: 'currentColor', opacity: i === os.ws ? 0.95 : 0.45 }} />
            ))}
          </span>
        </button>
        {focusApp && (
          <button onClick={() => os.setPopover('appmenu')} className="flex h-[26px] items-center gap-1 rounded-full px-3 hover:bg-white/10">
            {focusApp.name}
            <ChevronDown size={13} className="opacity-70" />
          </button>
        )}
      </div>
      {/* centre clock */}
      <button onClick={() => os.setPopover('calendar')} className={`flex h-[26px] items-center gap-2 rounded-full px-3 hover:bg-white/10 ${os.popover === 'calendar' ? 'bg-white/15' : ''}`}>
        <span>{fmtDate(day)}</span>
        <span className="tnum font-semibold">{fmtTime(minute, clock24)}</span>
        {os.speed !== 1 && <span className="rounded bg-white/15 px-1.5 text-[10px] font-bold">{os.speed === 0 ? 'PAUSED' : `${os.speed}×`}</span>}
        {unseen > 0 && <span className="h-1.5 w-1.5 rounded-full bg-[#ff6b6b]" />}
      </button>
      {/* right tray */}
      <div className="flex flex-1 items-center justify-end gap-1">
        <div className="flex h-[26px] items-center rounded-full bg-white/[0.06] p-0.5">
          {([0, 1, 2, 4] as Speed[]).map((sp) => (
            <button key={sp} title={sp === 0 ? 'Pause' : `${sp}× speed`} onClick={() => { os.setSpeed(sp); sfx('click'); }} className={`flex h-[22px] min-w-[26px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold transition ${os.speed === sp ? 'bg-white/90 text-black' : 'opacity-75 hover:bg-white/10'}`}>
              {sp === 0 ? <Pause size={11} fill="currentColor" /> : sp === 1 ? <Play size={10} fill="currentColor" /> : sp === 2 ? '2×' : <FastForward size={12} fill="currentColor" />}
            </button>
          ))}
        </div>
        <SleepButton />
        <button onClick={() => os.setPopover('quick')} className={`flex h-[26px] items-center gap-2.5 rounded-full px-3 hover:bg-white/10 ${os.popover === 'quick' ? 'bg-white/15' : ''}`}>
          <span className="flex items-center gap-1 tnum" title="Energy">
            <Zap size={13} fill={eColor} color={eColor} />
            {energy}
          </span>
          <span className="flex items-center gap-1 tnum" title="Bank balance">
            <Wallet size={13} className="opacity-80" />
            <span className={cash < 0 ? 'text-[#ff7b7b]' : ''}>{shortMoney(cash)}</span>
          </span>
          <Wifi size={13} className="opacity-80" />
          <Volume2 size={13} className="opacity-80" />
          <Power size={13} className="opacity-80" />
        </button>
      </div>
      {os.popover === 'calendar' && <CalendarPopover />}
      {os.popover === 'quick' && <QuickSettings onLogout={onLogout} />}
      {os.popover === 'appmenu' && focusWin && <AppMenu />}
    </div>
  );
}

function SleepButton() {
  const act = useGame((s) => s.act);
  const [confirm, setConfirm] = useState(false);
  const early = useG((g) => canSleep(g).message === 'early');
  return (
    <div className="relative">
      <button
        title="Sleep (end the day)"
        onClick={() => {
          if (early && !confirm) return setConfirm(true);
          setConfirm(false);
          act((s) => sleep(s));
          sfx('open');
        }}
        className="flex h-[26px] items-center gap-1.5 rounded-full px-2.5 hover:bg-white/10"
      >
        <Moon size={13} />
        <span className="text-[12px]">Sleep</span>
      </button>
      {confirm && (
        <div className="anim-pop absolute right-0 top-[32px] z-[9600] w-64 rounded-xl border border-line bg-base p-3 text-fg shadow-2xl">
          <div className="text-[13px] font-semibold">Sleep already?</div>
          <div className="mt-1 text-[12px] text-muted">You still have energy and time today. Sleeping now skips straight to tomorrow morning.</div>
          <div className="mt-3 flex justify-end gap-2">
            <button className="btn btn-sm" onClick={() => setConfirm(false)}>Not yet</button>
            <button className="btn btn-primary btn-sm" onClick={() => { setConfirm(false); act((s) => sleep(s)); sfx('open'); }}>Sleep</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Popover({ children, align, width }: { children: React.ReactNode; align: 'center' | 'right' | 'left'; width: number }) {
  const setPopover = useOS((s) => s.setPopover);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPopover(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setPopover]);
  const pos = align === 'center' ? { left: '50%', transform: 'translateX(-50%)' } : align === 'right' ? { right: 6 } : { left: 6 };
  return (
    <>
      <div className="fixed inset-0 z-[9590]" onMouseDown={() => setPopover(null)} />
      <div className="anim-pop absolute top-[38px] z-[9600] overflow-hidden rounded-2xl border border-line bg-base text-fg shadow-2xl" style={{ width, ...pos }}>
        {children}
      </div>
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
    <Popover align="center" width={680}>
      <div className="flex">
        <div className="flex w-[330px] flex-col border-r border-line">
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-2 text-[13px] font-semibold"><Bell size={14} /> Notifications</div>
            {items.length > 0 && <button className="btn btn-ghost btn-sm" onClick={clear}>Clear</button>}
          </div>
          <div className="max-h-[380px] min-h-[200px] flex-1 overflow-y-auto px-2 pb-2">
            {items.length === 0 && <div className="py-16 text-center text-[13px] text-muted">No notifications</div>}
            {items.slice().reverse().map((n) => (
              <div key={n.id} className="group relative mb-1 cursor-default rounded-xl bg-surface px-3 py-2 hover:bg-surface2" onClick={() => { if (n.app) { os.open(n.app, n.arg); os.setPopover(null); } }}>
                <div className="flex items-center justify-between text-[12.5px] font-semibold">{n.title}<span className="text-[10.5px] font-normal text-muted">{fmtDate(n.day)} {fmtTime(n.minute)}</span></div>
                <div className="text-[12px] text-muted">{n.body}</div>
                <button className="absolute right-1 top-1 hidden rounded p-0.5 text-muted hover:bg-hover group-hover:block" onClick={(e) => { e.stopPropagation(); remove(n.id); }}><X size={12} /></button>
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1 p-4">
          <div className="text-[12px] font-medium text-muted">{WEEKDAYS[d.weekday]}day</div>
          <div className="text-[20px] font-semibold">{d.dom} {MONTHS[d.month]}, Year {d.year}</div>
          <div className="mt-0.5 text-[12px] text-muted">{d.seasonName} · day {g.time.day} of your career</div>
          <div className="mt-3 grid grid-cols-7 gap-0.5 text-center text-[11px]">
            {WEEKDAYS.map((w) => <div key={w} className="py-1 font-semibold text-muted">{w[0]}</div>)}
            {Array.from({ length: firstWeekday }, (_, i) => <div key={'e' + i} />)}
            {Array.from({ length: 30 }, (_, i) => {
              const dd = firstOfMonth + i;
              const isToday = dd === g.time.day;
              const isPay = (dd - 1) % 7 === 6;
              const hasEvent = events.some((e) => e.day === dd);
              return (
                <div key={i} className={`relative flex h-7 items-center justify-center rounded-full tnum ${isToday ? 'bg-accent font-bold text-accentfg' : dd < g.time.day ? 'text-muted' : ''}`}>
                  {i + 1}
                  {(isPay || hasEvent) && !isToday && <span className="absolute bottom-0.5 h-1 w-1 rounded-full" style={{ background: hasEvent ? 'var(--accent)' : '#2fb873' }} />}
                </div>
              );
            })}
          </div>
          <div className="mt-3 text-[12px] font-semibold text-muted">Coming up</div>
          <div className="mt-1 space-y-1">
            {events.slice(0, 5).map((e, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-[12px]">
                <span className="h-2 w-2 rounded-full" style={{ background: e.color }} />
                <span className="flex-1 truncate">{e.text}</span>
                <span className="text-muted">{e.day === g.time.day ? 'Today' : e.day === g.time.day + 1 ? 'Tomorrow' : fmtDate(e.day)}</span>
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
  return (
    <Popover align="right" width={340}>
      <div className="p-3">
        <div className="flex items-center gap-3 rounded-xl bg-surface p-3">
          <Avatar name={g.character.name} size={40} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[14px] font-semibold">{g.character.name}</div>
            <div className="truncate text-[12px] text-muted">{job ? job.title : g.businesses.length ? `Founder, ${g.businesses[0].name}` : 'Looking for work'}</div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-muted">Balance</div>
            <div className="text-[14px] font-semibold tnum">{money(cashTotal(g))}</div>
          </div>
        </div>
        <div className="mt-3 space-y-2.5 px-1">
          <Meter icon={<Zap size={13} />} label="Energy" value={g.energy} color={g.energy > 60 ? '#2fb873' : g.energy > 25 ? '#f0a33a' : '#ef4f5f'} />
          <Meter icon={<Heart size={13} />} label="Health" value={Math.round(g.character.health)} color="#ef5a7e" />
          <Meter icon={<Smile size={13} />} label="Happiness" value={Math.round(g.character.happiness)} color="#f0a12f" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <QuickTile on={g.settings.sound} icon={g.settings.sound ? <Volume2 size={15} /> : <VolumeX size={15} />} label="Sound" onClick={() => act((s) => { s.settings.sound = !s.settings.sound; }, { quiet: true })} />
          <QuickTile on={dark} icon={dark ? <Moon size={15} /> : <Sun size={15} />} label={dark ? 'Dark style' : 'Light style'} onClick={() => act((s) => { s.settings.theme = dark ? 'daylight' : 'graphite'; }, { quiet: true })} />
          <QuickTile on={!g.settings.hideGambling} icon={<Gamepad2 size={15} />} label={g.settings.hideGambling ? 'Gambling hidden' : 'Gambling shown'} onClick={() => act((s) => { s.settings.hideGambling = !s.settings.hideGambling; }, { quiet: true })} />
          <QuickTile on={g.settings.autopilotWork} icon={<Zap size={15} />} label="Autopilot work" onClick={() => act((s) => { s.settings.autopilotWork = !s.settings.autopilotWork; }, { quiet: true })} />
        </div>
        <div className="mt-3 flex items-center gap-3 px-1">
          <Volume2 size={14} className="text-muted" />
          <input type="range" min={0} max={1} step={0.05} value={g.settings.volume} onChange={(e) => act((s) => { s.settings.volume = Number(e.target.value); }, { quiet: true })} className="flex-1 accent-[var(--accent)]" />
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
          <div className="text-[11px] text-muted">{lastSaved ? `Saved ${Math.max(0, Math.round((Date.now() - lastSaved) / 1000))}s ago` : 'Not saved yet'}</div>
          <div className="flex gap-1">
            <button className="btn btn-ghost btn-sm !px-2" title="Save now" onClick={() => save()}><Save size={14} /></button>
            <button className="btn btn-ghost btn-sm !px-2" title="Settings" onClick={() => { os.open('settings'); os.setPopover(null); }}><Cog size={14} /></button>
            <button className="btn btn-ghost btn-sm !px-2" title="Log out" onClick={() => { os.setPopover(null); onLogout(); }}><LogOut size={14} /></button>
          </div>
        </div>
      </div>
    </Popover>
  );
}

function Meter({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2 text-[12px]">
      <span className="text-muted">{icon}</span>
      <span className="w-[70px] text-muted">{label}</span>
      <div className="progress flex-1"><div style={{ width: `${value}%`, background: color }} /></div>
      <span className="w-7 text-right font-semibold tnum">{value}</span>
    </div>
  );
}

function QuickTile({ on, icon, label, onClick }: { on: boolean; icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`flex h-11 items-center gap-2 rounded-full px-4 text-left text-[12.5px] font-semibold transition ${on ? 'bg-accent text-accentfg' : 'bg-surface2 text-fg hover:bg-hover'}`}>
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}

function AppMenu() {
  const os = useOS();
  const w = os.wins.find((x) => x.id === os.focus)!;
  const app = appRegistry[w.app];
  const Item = ({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) => (
    <button disabled={disabled} className="block w-full rounded-lg px-3 py-1.5 text-left text-[13px] hover:bg-hover disabled:opacity-40" onClick={() => { onClick(); os.setPopover(null); }}>{label}</button>
  );
  return (
    <Popover align="left" width={230}>
      <div className="p-1.5">
        <Item label="New window" disabled={app.single} onClick={() => os.open(w.app, undefined, { single: false })} />
        <Item label={w.max ? 'Restore' : 'Maximize'} onClick={() => os.toggleMax(w.id)} />
        <Item label="Tile left" onClick={() => os.snapTo(w.id, 'left')} />
        <Item label="Tile right" onClick={() => os.snapTo(w.id, 'right')} />
        <div className="my-1 border-t border-line" />
        {Array.from({ length: os.wsCount }, (_, i) => (
          <Item key={i} label={`Move to workspace ${i + 1}`} disabled={w.ws === i} onClick={() => os.moveToWs(w.id, i)} />
        ))}
        <div className="my-1 border-t border-line" />
        <Item label={os.pinned.includes(w.app) ? 'Unpin from dock' : 'Pin to dock'} onClick={() => os.pin(w.app, !os.pinned.includes(w.app))} />
        <Item label="Quit" onClick={() => os.wins.filter((x) => x.app === w.app).forEach((x) => os.close(x.id))} />
      </div>
    </Popover>
  );
}
