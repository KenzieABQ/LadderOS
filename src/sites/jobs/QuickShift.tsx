import { useState } from 'react';
import { Zap, Clock, Bike, Truck, Dog, ClipboardList, Megaphone, GraduationCap, Laptop, Calculator, Wallet, Lock, CircleHelp } from 'lucide-react';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState } from '../../engine/types';
import { A, NotFound, usd } from '../kit';
import { GIGS, ENERGY, TIME, gigDiminish } from '../../config/economy';
import { SKILLS } from '../../config/skills';
import { doGig, gigPay, recentCount } from '../../engine/work';
import { openListings, titleOf, company, currentStage, playerStage } from '../../engine/jobs';
import { fmtDate } from '../../engine/calendar';
import { ApplyFlow, ApplicationsList, MatchBadge, Requirements, ago, payLabel } from './common';
import { sfx } from '../../os/sound';

const C = '#6d28d9';
const Y = '#ffd43b';
const ICONS: Record<string, typeof Zap> = { gig_delivery: Bike, gig_moving: Truck, gig_dogwalk: Dog, gig_survey: ClipboardList, gig_flyers: Megaphone, gig_tutor: GraduationCap, gig_pcfix: Laptop, gig_books: Calculator };

export function QuickShiftSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  let page;
  if (path === '/') page = <Gigs g={g} />;
  else if (path === '/shifts') page = <Shifts g={g} go={go} />;
  else if (parts[0] === 'shift' && parts[1]) page = <Shift g={g} id={parts[1]} go={go} />;
  else if (path === '/applications') page = <div className="mx-auto max-w-[760px] px-5 py-6"><h1 className="mb-4 text-[22px] font-black">My shift applications</h1><ApplicationsList go={go} color={C} jobUrl={(id) => '/shift/' + id} /></div>;
  else if (path === '/earnings') page = <Earnings g={g} />;
  else if (path === '/how') page = <How />;
  else page = <NotFound go={go} home="/" brand="QuickShift" color={C} />;
  const tabs: [string, string][] = [['/', 'Gigs today'], ['/shifts', 'Part-time shifts'], ['/earnings', 'Earnings'], ['/how', 'How it works']];
  return (
    <div className="min-h-full bg-[#f6f3ff] text-[#1d1530]" style={{ fontFamily: '"Trebuchet MS", system-ui, sans-serif' }}>
      <header className="flex items-center gap-5 px-6 py-3" style={{ background: C }}>
        <A to="/" go={go} className="flex items-center gap-1.5 text-[22px] font-black italic text-white"><Zap size={22} fill={Y} color={Y} /> QuickShift</A>
        <nav className="flex gap-1">
          {tabs.map(([to, l]) => <A key={to} to={to} go={go} className={`rounded-full px-3.5 py-1.5 text-[13px] font-bold ${path === to ? 'bg-white text-[#6d28d9]' : 'text-white/85 hover:bg-white/15'}`}>{l}</A>)}
        </nav>
        <div className="ml-auto flex items-center gap-2 rounded-full bg-black/20 px-3 py-1.5 text-[12.5px] font-bold text-white"><Zap size={13} /> Energy {g.energy}</div>
      </header>
      {page}
      <footer className="px-6 py-8 text-center text-[12px] text-black/50">QuickShift · same-day work, paid instantly · <A to="/how" go={go} className="underline">Fair pay promise</A> · <A to="rungs.jobs" go={go} className="underline">Looking for a career? Rungs</A></footer>
    </div>
  );
}

function Gigs({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const stage = Math.max(currentStage(g), playerStage(g));
  const recent = recentCount(g.stats.gigLog, g.time.day);
  const mult = gigDiminish(recent);
  const run = (id: string) => {
    const r = act((s) => doGig(s, id));
    setMsg({ ok: r.ok, text: r.message });
    sfx(r.ok ? 'coin' : 'bad');
  };
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h1 className="text-[26px] font-black">Gigs near you</h1>
          <div className="text-[13.5px] text-black/60">Each gig takes about {TIME.durations.gig / 60} hours and {ENERGY.gig} energy. Paid the moment you finish.</div>
        </div>
        <div className="rounded-xl bg-white px-4 py-2 text-right text-[12px] shadow-sm">
          <div className="font-bold">{recent} gig{recent === 1 ? '' : 's'} in the last 7 days</div>
          <div className={mult < 1 ? 'text-[#b4235a]' : 'text-black/60'}>Pay rate {Math.round(mult * 100)}%{mult < 1 ? ' (fewer good gigs left this week)' : ''}</div>
        </div>
      </div>
      {msg && <div className={`mb-4 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold ${msg.ok ? 'bg-[#e3f8ea] text-[#156b39]' : 'bg-[#ffe5ec] text-[#a3133f]'}`}>{msg.text}</div>}
      <div className="grid grid-cols-2 gap-3">
        {GIGS.map((x) => {
          const Icon = ICONS[x.id] ?? Zap;
          const locked = stage < x.minStage;
          const pay = gigPay(g, x.id);
          return (
            <div key={x.id} className={`relative overflow-hidden rounded-2xl bg-white p-4 shadow-sm ${locked ? 'opacity-60' : ''}`}>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: '#efe7ff', color: C }}><Icon size={22} /></div>
                <div className="flex-1">
                  <div className="text-[15px] font-bold">{x.name}</div>
                  <div className="text-[12px] text-black/60">Builds {SKILLS[x.skill].name} · {g.skills[x.skill].level >= 10 ? 'skill bonus active' : 'higher skill pays more'}</div>
                </div>
                <div className="text-right"><div className="text-[18px] font-black" style={{ color: C }}>{usd(pay)}</div><div className="text-[11px] text-black/50">base ${x.pay}</div></div>
              </div>
              <div className="mt-3 flex items-center justify-between text-[12px] text-black/60">
                <span className="flex items-center gap-3"><span className="flex items-center gap-1"><Clock size={12} /> 3h</span><span className="flex items-center gap-1"><Zap size={12} /> {ENERGY.gig}</span></span>
                {locked ? <span className="flex items-center gap-1 font-bold"><Lock size={12} /> Unlocks at career stage {x.minStage}</span> : <button className="rounded-full px-4 py-1.5 text-[13px] font-black text-[#1d1530]" style={{ background: Y }} onClick={() => run(x.id)}>Take gig</button>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-5 rounded-2xl border-2 border-dashed border-[#6d28d9]/30 p-4 text-[13px]">
        <b>Why does pay drop if I do lots of gigs?</b> The best-paid gigs go first. After a few in one week you get the leftovers. A real job pays more per hour once you have one: gigs are for filling gaps.
      </div>
    </div>
  );
}

function Shifts({ g, go }: { g: GameState; go: (u: string) => void }) {
  const list = openListings(g, 'quickshift').filter((l) => l.board === 'quickshift');
  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <div className="flex items-end justify-between">
        <div><h1 className="text-[26px] font-black">Part-time and entry shifts</h1><div className="text-[13.5px] text-black/60">One-tap applications. Employers reply within days.</div></div>
        <A to="/applications" go={go} className="rounded-full bg-white px-4 py-2 text-[13px] font-bold shadow-sm" style={{ color: C }}>My applications</A>
      </div>
      <div className="mt-4 space-y-2.5">
        {list.map((l) => {
          const t = titleOf(l.titleId);
          const c = company(g, l.companyId);
          const applied = g.applications.some((a) => a.listingId === l.id);
          return (
            <A key={l.id} to={'/shift/' + l.id} go={go} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm hover:ring-2 hover:ring-[#6d28d9]/30">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl text-[16px] font-black text-white" style={{ background: c.color }}>{c.name[0]}</div>
              <div className="flex-1"><div className="font-bold">{t.title}</div><div className="text-[12.5px] text-black/60">{c.name} · {ago(g, l.postedDay)}</div></div>
              <MatchBadge g={g} t={t} />
              <div className="w-[140px] text-right text-[13px] font-black" style={{ color: C }}>{applied ? 'Applied ✓' : `$${l.pay}/day`}</div>
            </A>
          );
        })}
        {!list.length && <div className="rounded-2xl bg-white p-8 text-center text-[13.5px] text-black/60">No shifts posted right now. New ones appear every day.</div>}
      </div>
    </div>
  );
}

function Shift({ g, id, go }: { g: GameState; id: string; go: (u: string) => void }) {
  const l = g.listings.find((x) => x.id === id);
  if (!l || l.expiresDay < g.time.day) return <div className="mx-auto max-w-[760px] px-5 py-10 text-center"><div className="text-[18px] font-bold">This shift is gone.</div><A to="/shifts" go={go} className="mt-2 inline-block font-bold underline" style={{ color: C }}>See open shifts</A></div>;
  const t = titleOf(l.titleId);
  const c = company(g, l.companyId);
  return (
    <div className="mx-auto max-w-[760px] space-y-4 px-5 py-6">
      <div className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="text-[22px] font-black">{t.title}</div>
        <div className="text-[13.5px] text-black/60">{c.name} · {c.city} · closes {fmtDate(l.expiresDay)}</div>
        <div className="mt-2 text-[14px] font-bold" style={{ color: C }}>{payLabel(l)}</div>
        <div className="mt-3"><Requirements g={g} t={t} /></div>
      </div>
      <ApplyFlow listing={l} style="quick" color={C} go={go} appsUrl="/applications" brand="QuickShift" />
    </div>
  );
}

function Earnings({ g }: { g: GameState }) {
  const tx = g.transactions.filter((t) => t.desc.startsWith('QuickShift gig')).slice(-30).reverse();
  const total = g.transactions.filter((t) => t.desc.startsWith('QuickShift gig')).reduce((a, t) => a + t.amount, 0);
  return (
    <div className="mx-auto max-w-[760px] px-5 py-6">
      <h1 className="text-[26px] font-black">Earnings</h1>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {[['Gigs done', String(g.stats.gigs)], ['Lifetime earned', usd(total)], ['This week', String(recentCount(g.stats.gigLog, g.time.day))]].map(([l, v]) => (
          <div key={l} className="rounded-2xl bg-white p-4 shadow-sm"><div className="text-[12px] font-bold uppercase text-black/50">{l}</div><div className="mt-1 text-[22px] font-black" style={{ color: C }}>{v}</div></div>
        ))}
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl bg-white shadow-sm">
        {tx.map((t) => <div key={t.id} className="flex items-center justify-between border-b border-black/5 px-4 py-2.5 text-[13px]"><span className="flex items-center gap-2"><Wallet size={14} className="text-black/40" />{t.desc.replace('QuickShift gig: ', '')}</span><span className="text-black/50">{fmtDate(t.day)}</span><span className="font-bold text-[#156b39]">+{usd(t.amount)}</span></div>)}
        {!tx.length && <div className="p-8 text-center text-[13.5px] text-black/60">No gigs yet. Your first one is a tap away.</div>}
      </div>
      <div className="mt-3 text-[12px] text-black/50">Gig income is taxable. Keep it in mind when you file your yearly return.</div>
    </div>
  );
}

function How() {
  const steps = [
    ['Pick a gig', 'Every gig shows the pay, time and energy before you start.'],
    ['Do the work', 'The gig takes a few hours of your day. Better skills earn a bonus.'],
    ['Get paid instantly', 'Money lands in your main bank account the moment you finish.'],
  ];
  return (
    <div className="mx-auto max-w-[760px] px-5 py-6">
      <h1 className="text-[26px] font-black">How QuickShift works</h1>
      <div className="mt-4 grid grid-cols-3 gap-3">
        {steps.map(([h, b], i) => <div key={h} className="rounded-2xl bg-white p-4 shadow-sm"><div className="flex h-8 w-8 items-center justify-center rounded-full font-black text-[#1d1530]" style={{ background: Y }}>{i + 1}</div><div className="mt-2 font-bold">{h}</div><div className="text-[13px] text-black/60">{b}</div></div>)}
      </div>
      <div className="mt-5 space-y-3 rounded-2xl bg-white p-5 text-[13.5px] leading-relaxed shadow-sm">
        <div className="flex items-center gap-2 font-bold"><CircleHelp size={16} /> Fair pay promise</div>
        <p>Pay drops by about 12% for each gig you took in the last 7 days, down to a floor of 30%. The first gigs of a week are the best ones.</p>
        <p>Some gigs need experience: tutoring, laptop repair and bookkeeping unlock once you reach career stage 2.</p>
        <p>We never ask workers to pay to join. Anyone who asks for a “starter kit fee” is not from QuickShift.</p>
      </div>
    </div>
  );
}
