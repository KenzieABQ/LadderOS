import { useEffect, useState } from 'react';
import { Crown, Landmark as Estate } from 'lucide-react';
import { retireStatus, retire } from '../../engine/legacy';
import { LEGACY, MAX_GENERATIONS, LEGACY_BONUS_PER_GEN, HEALTH } from '../../config/economy';
import { Dialog } from '../../ui/common';
import { Trophy, Target, Lock, Gift, ArrowRight, Sparkles, CheckCircle2, Circle, TrendingUp } from 'lucide-react';
import { useGame } from '../../store/game';
import { useOS, type Win } from '../../store/os';
import { MONEY_MILESTONES, MILESTONE_UNLOCKS } from '../../config/economy';
import { STAGES, JOB_BY_ID } from '../../config/careers';
import { SKILLS, SKILL_IDS, PATH_NAMES, PATH_COLORS } from '../../config/skills';
import type { GameState } from '../../engine/types';
import { netWorth, assetsBreakdown, nextMilestone, claimGoal, ACHIEVEMENTS } from '../../engine/progression';
import { currentStage, playerStage, company, interviewOpen } from '../../engine/jobs';
import { skillProgress } from '../../engine/skills';
import { fmtDate, money, daysToWeekEnd, daysToSeasonEnd, daysToHours } from '../../engine/calendar';
import { Avatar, Progress, Stat, Tabs } from '../../ui/common';
import { LineChart } from '../../ui/charts';
import { sfx } from '../../os/sound';
import { siteFor } from '../../sites/registry';

type Tab = 'overview' | 'skills' | 'achievements' | 'timeline' | 'stats' | 'legacy';

export function GoalsApp({ win }: { win: Win }) {
  const g = useGame((s) => s.game)!;
  const act = useGame((s) => s.act);
  const [tab, setTab] = useState<Tab>((['overview', 'skills', 'achievements', 'timeline', 'stats', 'legacy'] as Tab[]).includes(win.arg as Tab) ? (win.arg as Tab) : 'overview');
  useEffect(() => { if (!g.flags.goalsSeen) act((s) => { s.flags.goalsSeen = true; }, { quiet: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const claimable = g.goals.filter((x) => x.done && !x.claimed).length;
  const stage = Math.max(currentStage(g), playerStage(g));
  return (
    <div className="flex h-full flex-col bg-base text-fg">
      <div className="flex items-center gap-3 border-b border-line px-5 py-3">
        <Avatar name={g.character.name} size={40} />
        <div className="flex-1">
          <div className="text-[16px] font-semibold">{g.character.name}</div>
          <div className="text-[12px] text-muted">{g.job ? `${JOB_BY_ID[g.job.titleId].title}, ${company(g, g.job.companyId).name}` : g.businesses.length ? `Founder, ${g.businesses[0].name}` : 'Looking for work'} · age {g.character.age} · stage {stage}: {STAGES[stage - 1].name}{g.generation > 1 ? ` · generation ${g.generation}` : ''}</div>
        </div>
        <Tabs tabs={[{ id: 'overview', label: 'Overview', badge: claimable }, { id: 'skills', label: 'Skills' }, { id: 'achievements', label: 'Achievements' }, { id: 'timeline', label: 'Timeline' }, { id: 'stats', label: 'Stats' }, { id: 'legacy', label: 'Legacy' }]} value={tab} onChange={setTab} />
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === 'overview' && <Overview g={g} />}
        {tab === 'skills' && <Skills g={g} />}
        {tab === 'achievements' && <Achievements g={g} />}
        {tab === 'timeline' && <Timeline g={g} />}
        {tab === 'stats' && <Stats g={g} />}
        {tab === 'legacy' && <Legacy g={g} />}
      </div>
    </div>
  );
}

/** Concrete suggestions for what to do next. */
function nextSteps(g: GameState): { text: string; app: string; arg?: string }[] {
  const out: { text: string; app: string; arg?: string }[] = [];
  const iv = g.interviews.find((i) => i.status === 'scheduled');
  if (iv && interviewOpen(g, iv.id).ok) out.push({ text: 'Your interview is open now: join the call', app: 'interview', arg: iv.id });
  const offer = g.offers.find((o) => o.status === 'open');
  if (offer) out.push({ text: 'You have a job offer waiting in Mail', app: 'mail', arg: g.mail.find((m) => m.meta?.offerId === offer.id)?.id });
  if (!g.resumes.length) out.push({ text: 'Build your first resume', app: 'resume' });
  if (!g.job && g.resumes.length && g.applications.filter((a) => a.status === 'pending').length < 3) out.push({ text: 'Keep three applications open on Rungs', app: 'browser', arg: 'rungs.jobs' });
  if (g.job && g.flags.lastShiftDay !== g.time.day && g.energy >= 30) out.push({ text: 'Work today’s shift', app: 'work' });
  if (iv && !interviewOpen(g, iv.id).ok) out.push({ text: `Interview on ${fmtDate(iv.day)}: put it in your plans`, app: 'calendar' });
  if (retireStatus(g).ok) out.push({ text: 'You can retire and pass the torch to an heir', app: 'goals', arg: 'legacy' });
  const unread = g.mail.filter((m) => !m.read && m.folder === 'inbox').length;
  if (unread) out.push({ text: `Read ${unread} unread mail${unread > 1 ? 's' : ''}`, app: 'mail' });
  if (g.job && stage(g) >= 2 && siteFor('learnloft.edu') && !g.enrollments.some((e) => !e.completed)) out.push({ text: 'Take a course to unlock the next job level', app: 'browser', arg: 'learnloft.edu' });
  if (!g.job && g.energy >= 15) out.push({ text: 'Short on money? Do a gig on QuickShift', app: 'browser', arg: 'quickshift.work' });
  if (g.energy < 15) out.push({ text: 'You’re out of energy. Go to bed (7 to 9 hours before your alarm is best)', app: 'calendar' });
  return out.slice(0, 5);
}
const stage = (g: GameState) => Math.max(currentStage(g), playerStage(g));

function Overview({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const nw = netWorth(g);
  const b = assetsBreakdown(g);
  const next = nextMilestone(g);
  const prevM = [...MONEY_MILESTONES].reverse().find((m) => m < (next ?? Infinity) && g.milestones.some((x) => x.amount === m)) ?? 0;
  const steps = nextSteps(g);
  const hist = g.netWorthHistory.slice(-60);
  const weekly = g.goals.filter((x) => x.scope === 'weekly');
  const season = g.goals.filter((x) => x.scope === 'season' || x.scope === 'story');
  return (
    <div className="grid grid-cols-[1fr_320px] gap-4 p-5">
      <div className="space-y-4">
        <div className="card p-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[12px] font-medium uppercase tracking-wide text-muted">Net worth</div>
              <div className={`text-[30px] font-semibold tnum ${nw < 0 ? 'text-danger' : ''}`}>{money(nw)}</div>
              <div className="text-[12px] text-muted">Cash {money(b.cash)} · Investments {money(b.investments)} · Things {money(b.items + b.vehicle + b.home)} · Debt −{money(b.loans + b.cards)}</div>
            </div>
            {next && <div className="w-[220px] text-right">
              <div className="text-[12px] text-muted">Road to {money(next)}</div>
              <div className="mt-1.5"><Progress value={(nw - prevM) / (next - prevM)} /></div>
              <div className="mt-1 text-[11.5px] text-muted">{money(Math.max(0, next - nw))} to go · unlocks {MILESTONE_UNLOCKS[next].split(/[;:]/)[0].toLowerCase()}</div>
            </div>}
          </div>
          {hist.length > 2 && <div className="mt-3"><LineChart data={hist.map((h) => h.value)} labels={hist.map((h) => fmtDate(h.day))} height={130} format={(v) => money(v)} /></div>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <GoalList title="This week" sub={`New goals in ${daysToWeekEnd(g.time.day)} day${daysToWeekEnd(g.time.day) === 1 ? '' : 's'}`} goals={weekly} onClaim={(id) => { const r = act((s) => claimGoal(s, id)); if (r.ok) sfx('coin'); }} />
          <GoalList title="This season" sub={`Season ends in ${daysToSeasonEnd(g.time.day)} days`} goals={season} onClaim={(id) => { const r = act((s) => claimGoal(s, id)); if (r.ok) sfx('coin'); }} />
        </div>

        <div className="card p-4">
          <div className="mb-3 flex items-center gap-2 text-[14px] font-semibold"><Trophy size={15} /> Money milestones</div>
          <div className="grid grid-cols-4 gap-2">
            {MONEY_MILESTONES.map((m) => {
              const hit = g.milestones.find((x) => x.amount === m);
              return (
                <div key={m} className={`rounded-lg border p-2.5 ${hit ? 'border-accent bg-accentsoft' : 'border-line'}`}>
                  <div className="flex items-center justify-between text-[13px] font-semibold">{money(m).replace('.00', '')}{hit ? <CheckCircle2 size={14} className="text-accent" /> : <Lock size={12} className="text-muted" />}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-muted">{MILESTONE_UNLOCKS[m]}</div>
                  {hit && <div className="mt-1 text-[10.5px] text-accent">Day {hit.day}</div>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="space-y-4">
        <div className="card p-4">
          <div className="mb-2 flex items-center gap-2 text-[14px] font-semibold"><Sparkles size={15} className="text-accent" /> What to do next</div>
          <div className="space-y-1">
            {steps.map((s) => <button key={s.text} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[13px] hover:bg-hover" onClick={() => open(s.app, s.arg)}><ArrowRight size={14} className="shrink-0 text-accent" /> {s.text}</button>)}
            {!steps.length && <div className="text-[12.5px] text-muted">You’re on top of things. Work, learn, save.</div>}
          </div>
        </div>
        <div className="card p-4">
          <div className="mb-2 flex items-center gap-2 text-[14px] font-semibold"><TrendingUp size={15} /> Career</div>
          <div className="space-y-1.5">
            {STAGES.map((s) => (
              <div key={s.stage} className="flex items-center gap-2 text-[12.5px]">
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10.5px] font-bold ${s.stage <= stage(g) ? 'bg-accent text-accentfg' : 'bg-surface2 text-muted'}`}>{s.stage}</span>
                <span className={s.stage === stage(g) ? 'font-semibold' : s.stage < stage(g) ? '' : 'text-muted'}>{s.name}</span>
                <span className="ml-auto text-[11px] text-muted">{g.stageReached[s.stage] !== undefined ? `day ${g.stageReached[s.stage]}` : s.pay ? `~$${s.pay}/day` : ''}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Health" value={Math.round(g.character.health)} tone={g.character.health < HEALTH.low ? 'bad' : undefined} sub={g.character.health < HEALTH.low ? 'Low: skills learn 25% slower. Take rest days.' : 'Shifts wear it down; days off restore it.'} />
          <Stat label="Happiness" value={Math.round(g.character.happiness)} />
        </div>
      </div>
    </div>
  );
}

function GoalList({ title, sub, goals, onClaim }: { title: string; sub: string; goals: GameState['goals']; onClaim: (id: string) => void }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-[14px] font-semibold"><Target size={15} /> {title}</div>
      <div className="mb-2 text-[11.5px] text-muted">{sub}</div>
      <div className="space-y-2.5">
        {goals.map((x) => (
          <div key={x.id}>
            <div className="flex items-center gap-2 text-[12.5px]">
              {x.done ? <CheckCircle2 size={14} className="shrink-0 text-success" /> : <Circle size={14} className="shrink-0 text-muted" />}
              <span className={`flex-1 ${x.claimed ? 'text-muted line-through' : ''}`}>{x.text}</span>
              {x.done && !x.claimed ? <button className="btn btn-primary btn-sm" onClick={() => onClaim(x.id)}><Gift size={12} /> ${x.reward}</button> : <span className="text-[11px] text-muted">${x.reward}</span>}
            </div>
            {!x.done && <div className="ml-6 mt-1"><Progress value={x.progress / x.target} /></div>}
          </div>
        ))}
        {!goals.length && <div className="text-[12px] text-muted">No goals right now.</div>}
      </div>
    </div>
  );
}

function Skills({ g }: { g: GameState }) {
  const sorted = [...SKILL_IDS].sort((a, b) => g.skills[b].level - g.skills[a].level || SKILLS[a].name.localeCompare(SKILLS[b].name));
  return (
    <div className="grid grid-cols-2 gap-3 p-5">
      {sorted.map((k) => {
        const p = skillProgress(g, k);
        const path = SKILLS[k].path;
        return (
          <div key={k} className="card p-3">
            <div className="flex items-center justify-between">
              <div><div className="text-[13.5px] font-semibold">{SKILLS[k].name}</div><div className="text-[11.5px]" style={{ color: path === 'general' ? 'var(--muted)' : PATH_COLORS[path] }}>{path === 'general' ? 'All careers' : PATH_NAMES[path]}</div></div>
              <div className="text-[22px] font-semibold tnum">{p.level}</div>
            </div>
            <div className="mt-2"><Progress value={p.pct} color={path === 'general' ? undefined : PATH_COLORS[path]} /></div>
            <div className="mt-1 text-[11px] text-muted tnum">{Math.round(p.xp).toLocaleString()} / {p.need.toLocaleString()} XP · {SKILLS[k].desc}</div>
          </div>
        );
      })}
    </div>
  );
}

function Achievements({ g }: { g: GameState }) {
  const got = new Map(g.achievements.map((a) => [a.id, a.day]));
  return (
    <div className="p-5">
      <div className="mb-3 text-[13px] text-muted">{got.size} of {ACHIEVEMENTS.length} unlocked. Secret ones stay hidden until you find them.</div>
      <div className="grid grid-cols-3 gap-3">
        {ACHIEVEMENTS.map((a) => {
          const day = got.get(a.id);
          const hidden = a.secret && day === undefined;
          return (
            <div key={a.id} className={`card flex items-start gap-3 p-3 ${day === undefined ? 'opacity-60' : ''}`}>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${day !== undefined ? 'bg-accent text-accentfg' : 'bg-surface2 text-muted'}`}>{hidden ? <Lock size={15} /> : <Trophy size={16} />}</div>
              <div><div className="text-[13px] font-semibold">{hidden ? 'Secret achievement' : a.name}</div><div className="text-[11.5px] text-muted">{hidden ? 'Keep exploring.' : a.desc}</div>{day !== undefined && <div className="mt-0.5 text-[10.5px] text-accent">Day {day}</div>}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Timeline({ g }: { g: GameState }) {
  const items = [...g.log].reverse().slice(0, 200);
  return (
    <div className="p-5">
      {items.map((e, i) => (
        <div key={i} className="flex gap-3 py-1.5">
          <div className="w-16 shrink-0 text-right text-[11.5px] text-muted">Day {e.day}</div>
          <div className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${e.kind === 'level' ? 'bg-accent' : e.kind === 'bad' ? 'bg-danger' : e.kind === 'good' || e.kind === 'job' ? 'bg-success' : 'bg-muted'}`} />
          <div className="text-[13px]">{e.text}</div>
        </div>
      ))}
      {!items.length && <div className="text-[13px] text-muted">Your story starts here.</div>}
    </div>
  );
}

function Stats({ g }: { g: GameState }) {
  const s = g.stats;
  const rows: [string, string][] = [
    ['Days lived', String(s.daysPlayed)],
    ['Time played (game)', `${Math.round(s.minutesPlayed / 60)} game hours`],
    ['Real time (approx.)', `${daysToHours(s.daysPlayed).toFixed(1)} hours`],
    ['Total earned (gross)', money(s.totalEarned)],
    ['Tax and insurance paid', money(s.totalTax)],
    ['Shifts worked', String(s.shifts)],
    ['Gigs done', String(s.gigs)],
    ['Applications sent', String(s.applications)],
    ['Interviews', String(s.interviews)],
    ['Offers', String(s.offers)],
    ['Rejections', String(s.rejections)],
    ['Promotions', String(s.promotions)],
    ['Courses finished', String(s.coursesDone)],
    ['Scams avoided / fallen for', `${s.scamsAvoided} / ${s.scamsLost}`],
    ['Investment profit', money(s.investedProfit)],
    ['Highest net worth', money(s.maxNetWorth)],
    ...(g.settings.hideGambling ? [] : ([['Lifetime gambling result', money(s.gamblingNet)]] as [string, string][])),
  ];
  return (
    <div className="p-5">
      <div className="card overflow-hidden">
        {rows.map(([k, v]) => <div key={k} className="flex justify-between border-b border-line px-4 py-2 text-[13px] last:border-0"><span className="text-muted">{k}</span><span className="font-medium tnum">{v}</span></div>)}
      </div>
    </div>
  );
}

function Legacy({ g }: { g: GameState }) {
  const act = useGame((s) => s.act);
  const st = retireStatus(g);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const gens = [...g.family, null];
  return (
    <div className="mx-auto max-w-[880px] p-5">
      <div className="flex items-start gap-4">
        <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accentsoft text-accent"><Crown size={24} /></div>
        <div className="flex-1">
          <div className="text-[17px] font-semibold">Generation {g.generation} of {MAX_GENERATIONS}</div>
          <div className="text-[12.5px] text-muted">When you retire, your estate is taxed and part of it passes to your heir, who starts a new life with a head start: {Math.round(LEGACY_BONUS_PER_GEN * 100)}% more pay and XP for every generation before them, legacy job titles, and possibly no student debt. Inheritance never counts toward milestones or career stages: every generation climbs the ladder itself.</div>
          {g.legacyBonus > 0 && <div className="mt-1 text-[12.5px] text-accent">Your family bonus: +{Math.round(g.legacyBonus * 100)}% pay and XP.</div>}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-3">
        <Stat label="Estate today" value={money(st.estate)} />
        <Stat label="Inheritance tax" value={money(st.tax)} sub="0% up to $250k, 20% to $2M, 35% above" />
        <Stat label="Heir would receive" value={st.lastGen ? '—' : money(st.passedOn)} sub={st.lastGen ? 'Final generation' : `${Math.round(LEGACY.heirShare * 100)}% after tax, up to ${money(LEGACY.heirCap)}`} />
        <Stat label="Heir's tuition" value={st.lastGen ? '—' : st.tuitionPaid ? 'Paid' : 'Not covered'} sub={`Paid when ${money(LEGACY.tuitionFrom)}+ is left after tax`} />
      </div>

      <div className="card mt-4 p-4">
        <div className="flex items-center gap-2 text-[14px] font-semibold"><Estate size={16} /> Retirement</div>
        {st.ok ? (
          <div className="mt-1 text-[12.5px] text-success">{st.byAge ? `At ${g.character.age} you can retire whenever you like.` : 'You have earned the right to retire. There is no rush: every extra dollar grows the estate.'}</div>
        ) : (
          <>
            <div className="mt-1 text-[12.5px] text-muted">You can retire when you have both of these, or at any time from age {LEGACY.anyAge}:</div>
            <ul className="mt-2 space-y-1 text-[12.5px]">{st.missing.map((m) => <li key={m} className="flex items-center gap-2"><Circle size={12} className="text-muted" /> {m}</li>)}</ul>
          </>
        )}
        <button className="btn btn-primary mt-3" disabled={!st.ok} onClick={() => setConfirm(true)}>Retire…</button>
      </div>

      <div className="mt-5 text-[14px] font-semibold">Family history</div>
      <div className="mt-2 space-y-2">
        {gens.map((m, i) => m ? (
          <div key={i} className="card flex items-center gap-3 p-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-surface2 text-[12px] font-bold">G{m.gen}</div>
            <div className="flex-1"><div className="text-[13.5px] font-semibold">{m.name}</div><div className="text-[11.5px] text-muted">{m.title} · retired at {m.age} after {m.days} days · stage {m.stage} · {m.achievements} achievements{m.companies.length ? ` · founded ${m.companies.join(', ')}` : ''}</div></div>
            <div className="text-right text-[12px]"><div className="font-semibold tnum">{money(m.netWorth)}</div><div className="text-muted">passed on {money(m.passedOn)}</div></div>
          </div>
        ) : (
          <div key="you" className="card flex items-center gap-3 border-accent p-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-accent text-[12px] font-bold text-white">G{g.generation}</div>
            <div className="flex-1"><div className="text-[13.5px] font-semibold">{g.character.name} <span className="text-[11px] font-normal text-accent">you</span></div><div className="text-[11.5px] text-muted">Age {g.character.age} · day {g.time.day}</div></div>
            <div className="text-right text-[12px] font-semibold tnum">{money(netWorth(g))}</div>
          </div>
        ))}
      </div>

      {confirm && (
        <Dialog title="Retire for good?" onClose={() => setConfirm(false)} footer={<><button className="btn" onClick={() => setConfirm(false)}>Keep working</button><button className="btn btn-primary" onClick={() => { const r = act((s) => retire(s)); if (!r.ok) setErr(r.message); else sfx('level'); setConfirm(false); }}>Retire</button></>}>
          <div className="space-y-2 text-[13px]">
            <p>{g.character.name}’s working life ends today. This save becomes a record of it.</p>
            {st.lastGen ? <p>This is generation {MAX_GENERATIONS}: your family’s story will be complete.</p> : <p>Your heir receives <b>{money(st.passedOn)}</b> after <b>{money(st.tax)}</b> of inheritance tax{st.tuitionPaid ? ', and the family pays their tuition' : ''}. Their life starts in a new save.</p>}
          </div>
        </Dialog>
      )}
      {err && <div className="mt-2 text-[12.5px] text-danger">{err}</div>}
    </div>
  );
}
