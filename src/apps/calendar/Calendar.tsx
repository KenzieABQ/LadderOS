import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X, CalendarDays } from 'lucide-react';
import { useOS } from '../../store/os';
import { useGame } from '../../store/game';
import type { GameState } from '../../engine/types';
import { dateOf, fmtDate, fmtTime } from '../../engine/calendar';
import { MONTHS, WEEKDAYS } from '../../config/economy';
import { COURSE_BY_ID } from '../../config/catalog';
import { listing, titleOf, company } from '../../engine/jobs';

interface Ev { day: number; minute?: number; text: string; color: string; app?: string; arg?: string; done?: boolean; note?: boolean }

/** First game day of the month containing `day`. */
const monthStart = (day: number) => day - (dateOf(day).dom - 1);

function eventsBetween(g: GameState, from: number, to: number): Ev[] {
  const ev: Ev[] = [];
  for (let d = Math.max(1, from); d <= to; d++) {
    if (d % 7 === 0) ev.push({ day: d, text: g.job ? 'Payday, rent and bills' : 'Rent and bills', color: '#2fb873', done: d < g.time.day });
    if (d % 90 === 0) ev.push({ day: d, text: 'Season ends: promotion round', color: '#8b6cff', done: d < g.time.day });
    if (d % 360 === 0) ev.push({ day: d, text: 'Tax year closes', color: '#ef4f5f', done: d < g.time.day });
    const note = g.flags['calnote_' + d];
    if (note) ev.push({ day: d, text: String(note), color: '#f0a33a', note: true });
  }
  for (const iv of g.interviews) {
    if (iv.day < from || iv.day > to) continue;
    const l = listing(g, iv.listingId);
    const name = l ? `${titleOf(l.titleId).title}, ${company(g, l.companyId).name}` : 'Interview';
    ev.push({ day: iv.day, minute: iv.minute, text: `Interview: ${name}`, color: '#4a8bff', app: iv.status === 'scheduled' ? 'interview' : undefined, arg: iv.id, done: iv.status !== 'scheduled' });
  }
  for (const o of g.offers) if (o.status === 'open' && o.expiresDay >= from && o.expiresDay <= to) ev.push({ day: o.expiresDay, text: 'Job offer expires', color: '#f0a33a', app: 'mail' });
  for (const e of g.enrollments) {
    const c = COURSE_BY_ID[e.courseId];
    if (!c) continue;
    const d = e.startedDay + c.minDays;
    if (!e.completed && d >= from && d <= to) ev.push({ day: d, text: `${c.title}: ${c.exam ? 'exam opens' : 'can finish'}`, color: '#c074ff' });
  }
  for (const c of g.contracts) if (c.status === 'active' && c.deadlineDay >= from && c.deadlineDay <= to) ev.push({ day: c.deadlineDay, text: `Contract due: ${c.title}`, color: '#ef4f5f' });
  if (g.flags.taxDue) {
    const t = JSON.parse(String(g.flags.taxDue));
    if (t.deadline >= from && t.deadline <= to) ev.push({ day: t.deadline, text: 'Tax filing deadline', color: '#ef4f5f' });
  }
  return ev.sort((a, b) => a.day - b.day || (a.minute ?? 0) - (b.minute ?? 0));
}

export function CalendarApp() {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [start, setStart] = useState(monthStart(g.time.day));
  const [sel, setSel] = useState(g.time.day);
  const [adding, setAdding] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const m = dateOf(Math.max(1, start));
  const firstWeekday = ((start - 1) % 7 + 7) % 7;
  const events = useMemo(() => eventsBetween(g, start, start + 29), [g, start]);
  const dayEvents = events.filter((e) => e.day === sel);
  const sd = dateOf(Math.max(1, sel));

  return (
    <div className="flex h-full bg-base">
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="mb-3 flex items-center gap-2">
          <h1 className="text-[20px] font-semibold">{MONTHS[m.month]} <span className="font-normal text-muted">Year {m.year}</span></h1>
          <div className="ml-auto flex items-center gap-1">
            <button className="btn btn-sm" onClick={() => { setStart(monthStart(g.time.day)); setSel(g.time.day); }}>Today</button>
            <button className="btn btn-ghost btn-sm" disabled={start <= 1} onClick={() => setStart(start - 30)}><ChevronLeft size={16} /></button>
            <button className="btn btn-ghost btn-sm" onClick={() => setStart(start + 30)}><ChevronRight size={16} /></button>
          </div>
        </div>
        <div className="grid grid-cols-7 border-l border-t border-line text-[11.5px]">
          {WEEKDAYS.map((w) => <div key={w} className="border-b border-r border-line bg-surface px-2 py-1 font-semibold text-muted">{w}</div>)}
        </div>
        <div className="grid flex-1 grid-cols-7 grid-rows-5 border-l border-line text-[11.5px]">
          {Array.from({ length: 35 }, (_, i) => {
            const d = start - firstWeekday + i;
            const inMonth = d >= start && d < start + 30;
            const valid = d >= 1;
            const evs = events.filter((e) => e.day === d);
            return (
              <button key={i} disabled={!valid} onClick={() => setSel(d)} className={`relative flex min-h-0 flex-col items-stretch overflow-hidden border-b border-r border-line p-1 text-left ${sel === d ? 'bg-accentsoft' : 'hover:bg-hover'} ${!inMonth || !valid ? 'opacity-40' : ''}`}>
                <span className={`mb-0.5 inline-grid h-5 w-5 place-items-center self-start rounded-full text-[11px] ${d === g.time.day ? 'bg-accent font-semibold text-accentfg' : ''}`}>{valid ? dateOf(d).dom : ''}</span>
                {inMonth && evs.slice(0, 3).map((e, k) => <span key={k} className={`mb-[2px] truncate rounded px-1 text-[10px] leading-[15px] ${e.done ? 'line-through opacity-60' : ''}`} style={{ background: e.color + '28', color: e.color }}>{e.text}</span>)}
                {inMonth && evs.length > 3 && <span className="text-[10px] text-muted">+{evs.length - 3} more</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex w-[250px] shrink-0 flex-col border-l border-line bg-surface/50 p-4">
        <div className="text-[12px] font-medium text-muted">{WEEKDAYS[sd.weekday]}day{sel === g.time.day ? ' · today' : sel < g.time.day ? ' · past' : ` · in ${sel - g.time.day} day${sel - g.time.day > 1 ? 's' : ''}`}</div>
        <div className="mb-3 text-[18px] font-semibold">{fmtDate(Math.max(1, sel))}</div>
        <div className="flex-1 space-y-1.5 overflow-y-auto">
          {dayEvents.map((e, i) => (
            <div key={i} className={`group flex items-start gap-2 rounded-lg bg-surface p-2 ${e.app ? 'cursor-pointer hover:bg-surface2' : ''}`} onClick={() => e.app && open(e.app, e.arg)}>
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: e.color }} />
              <div className="min-w-0 flex-1">
                <div className={`text-[12.5px] ${e.done ? 'text-muted line-through' : ''}`}>{e.text}</div>
                {e.minute !== undefined && <div className="text-[11px] text-muted">{fmtTime(e.minute, g.settings.clock24)}</div>}
              </div>
              {e.note && <button className="hidden rounded p-0.5 text-muted hover:bg-hover group-hover:block" onClick={() => act((s) => { delete s.flags['calnote_' + sel]; }, { quiet: true })}><X size={12} /></button>}
            </div>
          ))}
          {!dayEvents.length && <div className="flex flex-col items-center py-8 text-center text-[12px] text-muted"><CalendarDays size={22} className="mb-2 opacity-60" />Nothing scheduled.</div>}
        </div>
        {sel >= g.time.day && (showAdd ? (
          <form className="mt-2 flex flex-col gap-1.5" onSubmit={(e) => { e.preventDefault(); if (!adding.trim()) return; act((s) => { s.flags['calnote_' + sel] = adding.trim().slice(0, 80); }, { quiet: true }); setAdding(''); setShowAdd(false); }}>
            <input autoFocus className="input h-8 text-[12.5px]" placeholder="Reminder text" value={adding} onChange={(e) => setAdding(e.target.value)} />
            <div className="flex gap-1.5"><button className="btn btn-primary btn-sm flex-1" type="submit">Save</button><button type="button" className="btn btn-sm" onClick={() => setShowAdd(false)}>Cancel</button></div>
          </form>
        ) : (
          <button className="btn btn-sm mt-2" onClick={() => setShowAdd(true)}><Plus size={13} /> Add reminder</button>
        ))}
        <div className="mt-2 text-[10.5px] text-muted">Reminders notify you the morning of that day.</div>
      </div>
    </div>
  );
}
