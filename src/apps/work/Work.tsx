import { useEffect, useRef, useState } from 'react';
import { Briefcase, Play, FastForward, Zap, Clock, TrendingUp, Award, Hammer, FolderGit2, History, LogOut, CheckCircle2, Circle, Globe, AlertTriangle, Star } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS, type Win } from '../../store/os';
import { JOB_BY_ID, STAGES } from '../../config/careers';
import { SKILLS, PATH_NAMES, PATH_COLORS } from '../../config/skills';
import { GIGS, ENERGY, TIME, GIG_LIMITS, gigDiminish } from '../../config/economy';
import { notify } from '../../engine/util';
import type { CareerPath, GameState } from '../../engine/types';
import { canWork, workShift, masteryOf, MASTERY_RANKS, MASTERY_XP, promotionCheck, workOnProject, PROJECT_SESSIONS, shiftEnergy, gigPay, gigOffers, gigToday, gigRating, recentCount, workContract } from '../../engine/work';
import { quitJob } from '../../engine/jobs';
import { company, computerTier, currentStage, playerStage } from '../../engine/jobs';
import { fmtDate } from '../../engine/calendar';
import { skillProgress } from '../../engine/skills';
import { Dialog, Empty, Progress, Stat, Glyph } from '../../ui/common';
import { Bars } from '../../ui/charts';
import { sfx } from '../../os/sound';
import { siteFor } from '../../sites/registry';
import type { TaskProps } from './tasks/common';
import { OrdersTask } from './tasks/Orders';
import { TicketsTask } from './tasks/Tickets';
import { InvoicesTask } from './tasks/Invoices';
import { TriageTask } from './tasks/Triage';
import { BriefTask } from './tasks/Brief';
import { PipesTask } from './tasks/Pipes';

export const TASKS: Record<CareerPath, { name: string; desc: string; C: (p: TaskProps) => React.ReactNode }> = {
  service: { name: 'Rush hour', desc: 'Build each customer’s order from the menu and serve it.', C: OrdersTask },
  tech: { name: 'Ticket queue', desc: 'Choose the fix that actually solves each ticket.', C: TicketsTask },
  finance: { name: 'Invoice check', desc: 'Flag invoices whose totals don’t add up.', C: InvoicesTask },
  health: { name: 'Triage desk', desc: 'Sort patients by how urgently they need care.', C: TriageTask },
  creative: { name: 'Client brief', desc: 'Set up each poster to match the client’s brief.', C: BriefTask },
  engineering: { name: 'Line connection', desc: 'Rotate tiles to connect supply to outlet.', C: PipesTask },
};

type Tab = 'job' | 'gigs' | 'freelance' | 'projects' | 'career';

export function WorkApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const [tab, setTab] = useState<Tab>((['job', 'gigs', 'freelance', 'projects', 'career'] as Tab[]).includes(win.arg as Tab) ? (win.arg as Tab) : 'job');
  const [shift, setShift] = useState<null | { seed: string }>(null);
  const items: [Tab, string, typeof Briefcase, number?][] = [
    ['job', 'My job', Briefcase],
    ['gigs', 'Gigs', Zap],
    ['freelance', 'Freelance', Hammer, g.contracts.filter((c) => c.status === 'active').length],
    ['projects', 'Portfolio', FolderGit2],
    ['career', 'Career', History],
  ];
  if (shift && g.job) return <ShiftRunner seed={shift.seed} onExit={() => setShift(null)} />;
  return (
    <div className="flex h-full bg-base text-fg">
      <div className="flex w-[180px] shrink-0 flex-col gap-0.5 border-r border-line bg-surface/50 p-2">
        {items.map(([id, label, Icon, badge]) => (
          <button key={id} onClick={() => setTab(id)} className={`side-item ${tab === id ? 'active' : ''}`}><Glyph icon={Icon} /> <span className="flex-1 text-left">{label}</span>{badge ? <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-accentfg">{badge}</span> : null}</button>
        ))}
        <div className="mt-auto rounded-lg bg-surface p-2.5 text-[11.5px] text-muted">
          <div className="flex items-center gap-1.5 font-semibold text-fg"><Zap size={12} /> Energy {g.energy}</div>
          <div className="mt-1">Shift {g.job ? shiftEnergy(g) : ENERGY.shift} · gig {ENERGY.gig} · contract {ENERGY.contract}</div>
        </div>
      </div>
      <div className="min-w-0 flex-1 overflow-auto">
        {tab === 'job' && <JobTab g={g} onStart={(seed) => setShift({ seed })} />}
        {tab === 'gigs' && <GigsTab g={g} />}
        {tab === 'freelance' && <FreelanceTab g={g} />}
        {tab === 'projects' && <ProjectsTab g={g} />}
        {tab === 'career' && <CareerTab g={g} />}
      </div>
    </div>
  );
}

function JobTab({ g, onStart }: { g: GameState; onStart: (seed: string) => void }) {
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmQuit, setConfirmQuit] = useState(false);
  if (!g.job && g.businesses.length) {
    return <Empty icon={Briefcase} title="You run your own company" text={`Founders don't take shifts. Put in a founder's day at ${g.businesses[0].name} from the Company Console instead.`} action={<button className="btn btn-primary" onClick={() => open('company', 'work')}>Open Company Console</button>} />;
  }
  if (!g.job) {
    return <Empty icon={Briefcase} title="You don't have a job yet" text="Apply on Rungs or QuickShift. Until then, gigs pay the same day." action={<div className="flex gap-2"><button className="btn btn-primary" onClick={() => open('browser', 'rungs.jobs')}>Find a job</button><button className="btn" onClick={() => open('browser', 'quickshift.work')}>Take a gig</button></div>} />;
  }
  const job = g.job;
  const t = JOB_BY_ID[job.titleId];
  const c = company(g, job.companyId);
  const chk = canWork(g);
  const m = masteryOf(g, t.path);
  const promo = promotionCheck(g);
  const task = TASKS[t.path];
  const nextRankXp = MASTERY_XP[m.rank + 1];
  const inRole = g.time.day - job.stageStartDay;
  return (
    <div className="space-y-4 p-5">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-xl text-[22px] font-bold text-white" style={{ background: c.color }}>{c.name[0]}</div>
        <div className="flex-1">
          <div className="text-[20px] font-semibold leading-tight">{t.title}</div>
          <div className="text-[13px] text-muted">{c.name} · manager {job.boss} · since {fmtDate(job.startDay)}</div>
          <div className="mt-1 flex items-center gap-2 text-[12px]"><span className="chip" style={{ color: PATH_COLORS[t.path] }}>{PATH_NAMES[t.path]}</span><span className="chip">Stage {t.stage} · {STAGES[t.stage - 1].name}</span>{t.partTime && <span className="chip">Part-time</span>}</div>
        </div>
        <button className="btn btn-sm btn-ghost text-muted" onClick={() => setConfirmQuit(true)}><LogOut size={13} /> Quit</button>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Stat label="Pay" value={`$${job.pay}`} sub="per shift" />
        <Stat label="This week" value={`${job.shiftsThisWeek}/${t.shiftsPerWeek}`} sub={`$${job.earnedThisWeek.toFixed(0)} earned`} />
        <Stat label="Performance" value={Math.round(job.performance * 100)} sub={job.warnings ? `${job.warnings} warning${job.warnings > 1 ? 's' : ''}` : 'rolling rating'} tone={job.performance >= 0.7 ? 'good' : job.performance < 0.45 ? 'bad' : undefined} />
        <Stat label="Payday" value={`${7 - ((g.time.day - 1) % 7)}d`} sub="every 7 days" />
      </div>

      <div className="card p-4">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className="text-[15px] font-semibold">Today’s shift: {task.name}</div>
            <div className="text-[12.5px] text-muted">{task.desc} Your score sets your weekly rating, promotions and bonuses. Walking out mid-task counts as a zero.</div>
            <div className="mt-2 flex items-center gap-4 text-[12px] text-muted">
              <span className="flex items-center gap-1"><Zap size={12} /> {shiftEnergy(g)} energy</span>
              <span className="flex items-center gap-1"><Clock size={12} /> {t.partTime ? 5 : TIME.durations.shift / 60} hours</span>
              <span className="flex items-center gap-1"><Star size={12} /> {MASTERY_RANKS[m.rank]}{m.rank ? ` (+${m.rank * 3}% pay)` : ''}</span>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <button className="btn btn-primary" disabled={!chk.ok} onClick={() => onStart(`${g.seed}-${g.time.day}-${g.stats.shifts}`)}><Play size={14} /> Start shift</button>
          </div>
        </div>
        {!chk.ok && <div className="mt-3 flex items-center gap-2 rounded-lg bg-surface2 px-3 py-2 text-[12.5px] text-muted"><AlertTriangle size={13} /> {chk.message}</div>}
        {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] ${msg.ok ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>{msg.text}</div>}
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[11.5px] text-muted"><span>Task mastery: {MASTERY_RANKS[m.rank]}</span><span>{nextRankXp ? `${m.xp}/${nextRankXp} to ${MASTERY_RANKS[m.rank + 1]}` : 'Max rank'} · best {m.best}</span></div>
          <Progress value={nextRankXp ? (m.xp - MASTERY_XP[m.rank]) / (nextRankXp - MASTERY_XP[m.rank]) : 1} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4">
          <div className="mb-2 flex items-center gap-2 text-[14px] font-semibold"><TrendingUp size={15} /> Weekly ratings</div>
          {job.reviews.length ? <Bars items={job.reviews.slice(-8).map((v, i) => ({ label: `W${i + 1}`, value: Math.round(v * 100), color: v >= 0.7 ? '#2fb873' : v >= 0.5 ? '#f0a33a' : '#ef4f5f' }))} height={110} /> : <div className="text-[12.5px] text-muted">Your first rating arrives on payday.</div>}
        </div>
        <div className="card p-4">
          <div className="mb-2 flex items-center gap-2 text-[14px] font-semibold"><Award size={15} /> Next promotion</div>
          {promo.next ? (
            <>
              <div className="text-[13px]">{promo.next.title} <span className="text-muted">· about ${Math.round(Math.max(job.pay * 1.12, promo.next.pay))}/day</span></div>
              <div className="mt-2 space-y-1 text-[12.5px]">
                {promo.eligible ? <div className="flex items-center gap-1.5 text-success"><CheckCircle2 size={14} /> Eligible. Promotions are decided at the end of the season.</div> : promo.missing.map((x) => <div key={x} className="flex items-start gap-1.5 text-muted"><Circle size={12} className="mt-0.5 shrink-0" /> {x}</div>)}
              </div>
              <div className="mt-2 text-[11.5px] text-muted">{inRole} days in role · season ends in {90 - ((g.time.day - 1) % 90)} days</div>
            </>
          ) : <div className="text-[12.5px] text-muted">You’re at the top of this ladder here. Look for bigger roles outside, or start a company.</div>}
        </div>
      </div>
      {confirmQuit && (
        <Dialog title="Quit your job?" onClose={() => setConfirmQuit(false)} footer={<><button className="btn" onClick={() => setConfirmQuit(false)}>Stay</button><button className="btn btn-danger" onClick={() => { act((s) => quitJob(s)); setConfirmQuit(false); }}>Hand in notice</button></>}>
          You will lose your income from {c.name}. Your pay for shifts already worked arrives on payday. Having a new offer first is usually smarter.
        </Dialog>
      )}
    </div>
  );
}

function ShiftRunner({ seed, onExit }: { seed: string; onExit: () => void }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const t = JOB_BY_ID[g.job!.titleId];
  const rank = masteryOf(g, t.path).rank;
  const task = TASKS[t.path];
  const [stage, setStage] = useState<'intro' | 'play' | 'result'>('intro');
  const [res, setRes] = useState<{ ok: boolean; text: string; score?: number; pay?: number; xp?: number } | null>(null);
  // closing the window or leaving mid-task is walking off the job: the shift counts with a score of 0
  const live = useRef(stage);
  live.current = stage;
  useEffect(() => () => {
    if (live.current === 'play') {
      useGame.getState().act((s) => {
        const r = workShift(s, 0);
        if (r.ok) notify(s, 'You walked off your shift', 'Leaving the task part-way counts as a score of 0 on this week’s rating.', 'bad', 'work');
        return r;
      });
    }
  }, []);
  const done = (score: number) => {
    live.current = 'result';
    const r = act((s) => workShift(s, score));
    setRes({ ok: r.ok, text: r.message, score: Number(r.data?.score ?? score), pay: Number(r.data?.pay ?? 0), xp: Number(r.data?.xp ?? 0) });
    setStage('result');
    sfx(r.ok ? (score >= 0.7 ? 'level' : 'coin') : 'bad');
  };
  if (stage === 'play') { const C = task.C; return <div className="h-full bg-base text-fg"><C rank={rank} seed={seed} onDone={done} /></div>; }
  return (
    <div className="flex h-full items-center justify-center bg-base p-6 text-fg">
      <div className="card w-[420px] p-6 text-center">
        {stage === 'intro' ? (
          <>
            <div className="text-[12px] uppercase tracking-wide text-muted">{t.title}</div>
            <div className="mt-1 text-[22px] font-semibold">{task.name}</div>
            <div className="mt-2 text-[13px] text-muted">{task.desc}</div>
            <div className="mt-3 text-[12.5px]">Difficulty: <b>{MASTERY_RANKS[rank]}</b>. Higher mastery means harder tasks and better pay.</div>
            <div className="mt-5 flex justify-center gap-2"><button className="btn" onClick={onExit}>Not now</button><button className="btn btn-primary" onClick={() => setStage('play')}><Play size={14} /> Begin</button></div>
          </>
        ) : (
          <>
            <div className="text-[44px] font-bold tnum" style={{ color: (res?.score ?? 0) >= 0.7 ? '#2fb873' : (res?.score ?? 0) >= 0.5 ? '#f0a33a' : '#ef4f5f' }}>{Math.round((res?.score ?? 0) * 100)}</div>
            <div className="text-[14px] font-semibold">{(res?.score ?? 0) >= 0.85 ? 'Outstanding shift!' : (res?.score ?? 0) >= 0.65 ? 'Solid work.' : (res?.score ?? 0) >= 0.45 ? 'An okay shift.' : 'A rough day.'}</div>
            <div className={`mt-2 text-[13px] ${res?.ok ? 'text-muted' : 'text-danger'}`}>{res?.text}</div>
            {res?.ok && <div className="mt-3 flex justify-center gap-4 text-[12.5px]"><span>+${res.pay?.toFixed(2)} on payday</span><span>+{res.xp} {SKILLS[t.main].name} XP</span></div>}
            <button className="btn btn-primary mt-5" onClick={onExit}>Done</button>
          </>
        )}
      </div>
    </div>
  );
}

function GigsTab({ g }: { g: GameState }) {
  const open = useOS((s) => s.open);
  const offers = gigOffers(g);
  const st = gigToday(g);
  const rating = gigRating(g);
  const left = Math.max(0, GIG_LIMITS.perDay - st.done);
  return (
    <div className="p-5">
      <div className="flex items-center justify-between">
        <div><div className="text-[17px] font-semibold">Gigs</div><div className="text-[12.5px] text-muted">Today’s QuickShift board. Each gig is a short task: pay follows how well you do it. {GIG_LIMITS.perDay} gigs a day at most.</div></div>
        <button className="btn btn-sm" onClick={() => open('browser', 'quickshift.work')}><Globe size={13} /> quickshift.work</button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Stat label="Gigs left today" value={`${left}/${GIG_LIMITS.perDay}`} sub="new board every morning" />
        <Stat label="Rating" value={rating === null ? 'New' : rating.toFixed(1)} sub={rating === null ? 'no reviews yet' : rating < 3 ? 'below 3: clients pay 10% less' : rating >= 4.6 ? 'top rated: +8% pay' : 'out of 5'} />
        <Stat label="Pay rate" value={`${Math.round(gigDiminish(recentCount(g.stats.gigLog, g.time.day)) * 100)}%`} sub={`${recentCount(g.stats.gigLog, g.time.day)} gigs in 7 days`} />
      </div>
      {st.active && (
        <div className="mt-3 flex items-center gap-3 rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-[12.5px]">
          <AlertTriangle size={14} className="text-accent" /><span className="flex-1">You took a gig for {st.active.client} and haven’t done it yet. Unfinished gigs count as a no-show tonight.</span>
          <button className="btn btn-primary btn-sm" onClick={() => open('browser', `quickshift.work/gig/${st.active!.offerId}`)}>Continue</button>
        </div>
      )}
      <div className="mt-3 space-y-1.5">
        {offers.map((o) => {
          const x = GIGS.find((y) => y.id === o.gigId)!;
          const taken = st.taken.includes(o.id);
          return (
            <div key={o.id} className="flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2">
              <div className="flex-1"><div className="text-[13.5px] font-medium">{x.name} <span className="text-muted">· {o.client}, {o.where}</span></div><div className="text-[11.5px] text-muted">{o.detail} · {SKILLS[x.skill].name} · 3h · {ENERGY.gig} energy</div></div>
              <div className="w-28 text-right text-[12.5px] font-semibold tnum">up to ${(gigPay(g, x.id) * 1.3).toFixed(0)}</div>
              <button className="btn btn-sm w-[86px]" disabled={taken || !left} onClick={() => open('browser', 'quickshift.work')}>{taken ? 'Taken' : 'View'}</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function FreelanceTab({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const active = g.contracts.filter((c) => c.status === 'active');
  return (
    <div className="p-5">
      <div className="flex items-center justify-between">
        <div><div className="text-[17px] font-semibold">Freelance contracts</div><div className="text-[12.5px] text-muted">Find and accept contracts on Taskforge, then work sessions here.</div></div>
        <button className="btn btn-sm" onClick={() => open('browser', 'taskforge.io')}><Globe size={13} /> taskforge.io</button>
      </div>
      {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] ${msg.ok ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>{msg.text}</div>}
      <div className="mt-3 space-y-2">
        {active.map((c) => (
          <div key={c.id} className="card p-3">
            <div className="flex items-center gap-3">
              <div className="flex-1"><div className="text-[14px] font-semibold">{c.title}</div><div className="text-[12px] text-muted">{SKILLS[c.skill].name} · ${c.pay} · due {fmtDate(c.deadlineDay)}</div></div>
              <button className="btn btn-sm btn-primary" onClick={() => { const r = act((s) => workContract(s, c.id)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'click' : 'bad'); }}>Work session</button>
            </div>
            <div className="mt-2"><Progress value={c.done / c.sessions} /></div>
          </div>
        ))}
        {!active.length && <div className="rounded-lg border border-dashed border-line p-6 text-center text-[13px] text-muted">No active contracts. Taskforge lists work for your skill levels.</div>}
      </div>
    </div>
  );
}

function ProjectsTab({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const prog = Number(g.flags.projectProgress || 0);
  const tier = computerTier(g);
  return (
    <div className="p-5">
      <div className="text-[17px] font-semibold">Portfolio projects</div>
      <div className="text-[12.5px] text-muted">Some mid and senior jobs need a finished project. Each session takes 3 hours and builds your main skill.</div>
      <div className="card mt-4 p-4">
        <div className="flex items-center justify-between text-[13.5px]"><span className="font-semibold">Project #{g.projects + 1}</span><span className="text-muted">{prog}/{PROJECT_SESSIONS} sessions</span></div>
        <div className="mt-2"><Progress value={prog / PROJECT_SESSIONS} /></div>
        <div className="mt-3 flex items-center gap-2">
          <button className="btn btn-primary btn-sm" disabled={tier < 1} onClick={() => { const r = act((s) => workOnProject(s)); setMsg({ ok: r.ok, text: r.message }); sfx(r.ok ? 'click' : 'bad'); }}>Work on project</button>
          {tier < 1 && <span className="text-[12px] text-muted">Needs a tier-1 computer or better.{siteFor('crateful.shop') && <> <button className="underline" onClick={() => open('browser', 'crateful.shop')}>Shop for one</button></>}</span>}
        </div>
        {msg && <div className={`mt-3 rounded-lg px-3 py-2 text-[12.5px] ${msg.ok ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>{msg.text}</div>}
      </div>
      <div className="mt-3 text-[12.5px] text-muted">Finished projects: <b className="text-fg">{g.projects}</b>. They are saved in Files › Documents.</div>
    </div>
  );
}

function CareerTab({ g }: { g: GameState }) {
  const stage = Math.max(currentStage(g), playerStage(g));
  const rows = [...g.career].reverse();
  const main = g.job ? JOB_BY_ID[g.job.titleId].main : null;
  return (
    <div className="space-y-4 p-5">
      <div>
        <div className="text-[17px] font-semibold">Career ladder</div>
        <div className="mt-3 flex gap-1">
          {STAGES.map((s) => (
            <div key={s.stage} className="flex-1">
              <div className="h-2 rounded-full" style={{ background: s.stage <= stage ? 'var(--accent)' : 'var(--surface-2)' }} />
              <div className={`mt-1 text-[11px] ${s.stage === stage ? 'font-semibold text-fg' : 'text-muted'}`}>{s.stage}. {s.name}</div>
              {g.stageReached[s.stage] !== undefined && <div className="text-[10.5px] text-muted">day {g.stageReached[s.stage]}</div>}
            </div>
          ))}
        </div>
      </div>
      {main && (
        <div className="card p-4">
          <div className="text-[13px] font-semibold">Main skill: {SKILLS[main].name} level {g.skills[main].level}</div>
          <div className="mt-2"><Progress value={skillProgress(g, main).pct} /></div>
        </div>
      )}
      <div className="card overflow-hidden">
        <div className="border-b border-line px-4 py-2.5 text-[13px] font-semibold">Work history</div>
        {g.job && <Row title={JOB_BY_ID[g.job.titleId].title} co={company(g, g.job.companyId).name} when={`${fmtDate(g.job.startDay)} – now`} pay={g.job.pay} note="Current" />}
        {rows.map((r, i) => <Row key={i} title={JOB_BY_ID[r.titleId]?.title ?? r.titleId} co={g.companies.find((c) => c.id === r.companyId)?.name ?? ''} when={`${r.startDay > 0 ? fmtDate(r.startDay) : 'before'} – ${fmtDate(r.endDay)}`} pay={r.pay} note={r.reason} />)}
        {!g.job && !rows.length && <div className="p-4 text-[12.5px] text-muted">No jobs yet.</div>}
      </div>
    </div>
  );
}

function Row({ title, co, when, pay, note }: { title: string; co: string; when: string; pay: number; note: string }) {
  return <div className="flex items-center gap-3 border-b border-line px-4 py-2.5 text-[13px] last:border-0"><div className="flex-1"><div className="font-medium">{title}</div><div className="text-[12px] text-muted">{co} · {when}</div></div><div className="text-[12px] text-muted">{note}</div><div className="w-20 text-right tnum">${pay}/day</div></div>;
}
