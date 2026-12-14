import { useState } from 'react';
import { Zap, Clock, Bike, Truck, Dog, ClipboardList, Megaphone, GraduationCap, Laptop, Calculator, Wallet, Lock, CircleHelp } from '../iconsets/pifill';
import { useGame } from '../../store/game';
import type { SiteProps } from '../types';
import type { GameState } from '../../engine/types';
import { A, NotFound, usd } from '../kit';
import { GIGS, ENERGY, TIME, GIG_LIMITS, gigDiminish } from '../../config/economy';
import { SKILLS } from '../../config/skills';
import { gigPay, recentCount, gigOffers, gigToday, gigRating, ratingMult, canTakeGig, startGig } from '../../engine/work';
import { GigRunner, GIG_GAMES, Stars } from './gigs';
import { openListings, titleOf, company, currentStage, playerStage } from '../../engine/jobs';
import { fmtDate } from '../../engine/calendar';
import { ApplyFlow, ApplicationsList, MatchBadge, Requirements, ago, payLabel } from './common';
import { sfx } from '../../os/sound';
import { Logos } from '../logos';

const C = '#6d28d9';
const Y = '#ffd43b';
const ICONS: Record<string, typeof Zap> = { gig_delivery: Bike, gig_moving: Truck, gig_dogwalk: Dog, gig_survey: ClipboardList, gig_flyers: Megaphone, gig_tutor: GraduationCap, gig_pcfix: Laptop, gig_books: Calculator };

export function QuickShiftSite(p: SiteProps) {
  const { path, go } = p;
  const g = useGame((s) => s.game!);
  const parts = path.split('/').filter(Boolean);
  let page;
  if (path === '/') page = <Gigs g={g} go={go} />;
  else if (parts[0] === 'gig' && parts[1]) page = <GigRunner offerId={parts[1]} go={go} />;
  else if (path === '/shifts') page = <Shifts g={g} go={go} />;
  else if (parts[0] === 'shift' && parts[1]) page = <Shift g={g} id={parts[1]} go={go} />;
  else if (path === '/applications') page = <div className="mx-auto max-w-[760px] px-5 py-6"><h1 className="mb-4 text-[22px] font-black">My shift applications</h1><ApplicationsList go={go} color={C} jobUrl={(id) => '/shift/' + id} /></div>;
  else if (path === '/earnings') page = <Earnings g={g} />;
  else if (path === '/how') page = <How />;
  else page = <NotFound go={go} home="/" brand="QuickShift" color={C} />;
  const tabs: [string, string][] = [['/', 'Gigs today'], ['/shifts', 'Part-time shifts'], ['/earnings', 'Earnings'], ['/how', 'How it works']];
  return (
    <div className="min-h-full bg-[#f6f3ff] text-[#1d1530]" style={{ fontFamily: 'var(--site-body)' }}>
      <header className="flex items-center gap-5 px-6 py-3" style={{ background: C }}>
        <A to="/" go={go} className="flex items-center"><Logos.quickshift /></A>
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

function Gigs({ g, go }: { g: GameState; go: (u: string) => void }) {
  const act = useGame((s) => s.act);
  const [msg, setMsg] = useState<string | null>(null);
  const stage = Math.max(currentStage(g), playerStage(g));
  const recent = recentCount(g.stats.gigLog, g.time.day);
  const mult = gigDiminish(recent);
  const offers = gigOffers(g);
  const st = gigToday(g);
  const rating = gigRating(g);
  const left = Math.max(0, GIG_LIMITS.perDay - st.done);
  const take = (id: string) => {
    const r = act((s) => startGig(s, id));
    if (!r.ok) { setMsg(r.message); sfx('bad'); return; }
    sfx('click');
    go('/gig/' + id);
  };
  return (
    <div className="mx-auto max-w-[880px] px-5 py-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-black">Today’s gigs</h1>
          <div className="text-[13.5px] text-black/60">A fresh board every morning. Each gig is about {TIME.durations.gig / 60} hours and {ENERGY.gig} energy, and pay depends on how well you do the job.</div>
        </div>
        <div className="flex gap-2 text-[12px]">
          <div className="rounded-xl bg-white px-3.5 py-2 shadow-sm"><div className="font-black">{left} of {GIG_LIMITS.perDay} left today</div><div className="text-black/55">daily limit per worker</div></div>
          <div className="rounded-xl bg-white px-3.5 py-2 shadow-sm"><div className="flex items-center gap-1.5 font-black">{rating === null ? 'New worker' : <><Stars value={rating} size={12} /> {rating.toFixed(1)}</>}</div><div className="text-black/55">{rating === null ? 'no reviews yet' : ratingMult(g) < 1 ? 'low rating: −10% pay' : ratingMult(g) > 1 ? 'top rated: +8% pay' : 'your rating'}</div></div>
          <div className="rounded-xl bg-white px-3.5 py-2 shadow-sm"><div className={`font-black ${mult < 1 ? 'text-[#b4235a]' : ''}`}>Pay rate {Math.round(mult * 100)}%</div><div className="text-black/55">{recent} gig{recent === 1 ? '' : 's'} in 7 days</div></div>
        </div>
      </div>
      {st.active && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl px-4 py-3 text-[13.5px] font-bold text-white" style={{ background: C }}>
          <Clock size={16} /> <span className="flex-1">You’re booked with {st.active.client}. Finish it today: an unfinished gig is a no-show.</span>
          <A to={'/gig/' + st.active.offerId} go={go} className="rounded-full px-4 py-1.5 text-[13px] font-black text-[#1d1530]" style={{ background: Y }}>Continue gig</A>
        </div>
      )}
      {!left && !st.active && <div className="mb-4 rounded-xl bg-[#fff6d6] px-4 py-2.5 text-[13.5px] font-semibold text-[#7a5a00]">That’s your {GIG_LIMITS.perDay} gigs for today. New gigs go up tomorrow morning.</div>}
      {msg && <div className="mb-4 rounded-xl bg-[#ffe5ec] px-4 py-2.5 text-[13.5px] font-semibold text-[#a3133f]">{msg}</div>}
      <div className="grid grid-cols-2 gap-3">
        {offers.map((o) => {
          const x = GIGS.find((y) => y.id === o.gigId)!;
          const Icon = ICONS[x.id] ?? Zap;
          const taken = st.taken.includes(o.id);
          const base = gigPay(g, x.id) * ratingMult(g);
          const chk = canTakeGig(g, o.id);
          return (
            <div key={o.id} className={`relative overflow-hidden rounded-2xl bg-white p-4 shadow-sm ${taken ? 'opacity-60' : ''}`}>
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: '#efe7ff', color: C }}><Icon size={22} /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold">{x.name}</div>
                  <div className="text-[12px] text-black/60">{o.client} · {o.where}</div>
                </div>
                <div className="text-right"><div className="text-[17px] font-black" style={{ color: C }}>{usd(base * 0.3)}–{usd(base * 1.3)}</div><div className="text-[11px] text-black/50">by how well you do</div></div>
              </div>
              <div className="mt-2 text-[12.5px]">{o.detail}</div>
              <div className="mt-1 text-[11.5px] text-black/50">Task: {GIG_GAMES[x.id]?.title} · builds {SKILLS[x.skill].name}</div>
              <div className="mt-3 flex items-center justify-between text-[12px] text-black/60">
                <span className="flex items-center gap-3"><span className="flex items-center gap-1"><Clock size={12} /> 3h</span><span className="flex items-center gap-1"><Zap size={12} /> {ENERGY.gig}</span></span>
                {taken ? <span className="font-black">{st.active?.offerId === o.id ? 'In progress' : 'Done'}</span>
                  : <button className="rounded-full px-4 py-1.5 text-[13px] font-black text-[#1d1530] disabled:opacity-40" style={{ background: Y }} disabled={!chk.ok} title={chk.ok ? '' : chk.message} onClick={() => take(o.id)}>Take gig</button>}
              </div>
            </div>
          );
        })}
      </div>
      {stage < 2 && <div className="mt-3 flex items-center gap-2 text-[12.5px] text-black/55"><Lock size={13} /> Tutoring, laptop repair and bookkeeping gigs appear once you reach career stage 2.</div>}
      <div className="mt-5 rounded-2xl border-2 border-dashed border-[#6d28d9]/30 p-4 text-[13px]">
        <b>How pay works.</b> Turning up earns about 30% of the rate; great work earns the full rate and a tip. Leaving a gig half-done is a no-show: no pay and a 1-star review. The best gigs go first, so pay falls the more gigs you take in a week. Gigs fill gaps: a real job pays more.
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
    ['Pick a gig', 'A new board each morning. You can take two gigs a day.'],
    ['Do the work', 'Every gig is a short task. Your score sets the pay, a tip and your star rating.'],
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
        <p>Each worker can take {GIG_LIMITS.perDay} gigs a day from that morning’s board. Gigs must finish by midnight.</p>
        <p>Pay follows your work: about 30% of the rate for turning up, the full rate for great work, and tips for excellent work. Leaving a gig half-done pays nothing and earns a 1-star review.</p>
        <p>Your star rating is the average of your last 10 reviews. Below 3 stars clients pay 10% less; 4.6 stars and up earns 8% more.</p>
        <p>Pay also drops by about 12% for each gig you took in the last 7 days, down to a floor of 30%. The first gigs of a week are the best ones.</p>
        <p>Some gigs need experience: tutoring, laptop repair and bookkeeping unlock once you reach career stage 2.</p>
        <p>We never ask workers to pay to join. Anyone who asks for a “starter kit fee” is not from QuickShift.</p>
      </div>
    </div>
  );
}
