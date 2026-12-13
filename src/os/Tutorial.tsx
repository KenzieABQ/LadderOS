import { useEffect, useState } from 'react';
import { GraduationCap, ChevronDown, ChevronUp, Check } from 'lucide-react';
import { useGame } from '../store/game';
import { useOS } from '../store/os';
import type { GameState } from '../engine/types';
import { sfx } from './sound';

interface Step {
  title: string;
  text: string;
  done: (g: GameState) => boolean;
  cta: string;
  go: (open: (app: string, arg?: string) => void, g: GameState) => void;
}

export const TUTORIAL_STEPS: Step[] = [
  {
    title: 'Read your mail',
    text: 'Your friend Sam sent you a plan. Open Mail from the taskbar at the bottom of the screen and read it.',
    done: (g) => g.mail.some((m) => m.category === 'social' && m.read),
    cta: 'Open Mail',
    go: (open, g) => open('mail', g.mail.find((m) => m.category === 'social')?.id),
  },
  {
    title: 'Build your first resume',
    text: 'Open Resume Builder, pick a summary, the skills you are best at and keywords like "customer service". Save it.',
    done: (g) => g.resumes.length > 0,
    cta: 'Open Resume Builder',
    go: (open) => open('resume'),
  },
  {
    title: 'Apply to three entry jobs',
    text: 'In the Browser, go to rungs.jobs and apply to the three entry jobs at the top: Copperleaf Coffee, Northpoint Logistics and Brightmart.',
    done: (g) => g.applications.filter((a) => g.listings.find((l) => l.id === a.listingId)?.tutorial).length >= 3,
    cta: 'Open rungs.jobs',
    go: (open) => open('browser', 'rungs.jobs'),
  },
  {
    title: 'Pass your interview',
    text: 'One rejected you, one never answered (normal!) and one invited you. Join the video interview from the invite in Mail.',
    done: (g) => g.interviews.some((i) => i.status === 'done'),
    cta: 'Join interview',
    go: (open, g) => {
      const iv = g.interviews.find((i) => i.status === 'scheduled');
      if (iv) open('interview', iv.id);
      else open('mail');
    },
  },
  {
    title: 'Accept the offer',
    text: 'An offer is in your inbox. Accept it. (You could negotiate, but there is a risk the company walks away.)',
    done: (g) => !!g.job,
    cta: 'Open Mail',
    go: (open, g) => open('mail', g.mail.find((m) => m.meta?.offerId)?.id),
  },
  {
    title: 'Work your first shift',
    text: 'Open Work and start a shift. Serve customers quickly and correctly: your score affects your weekly rating.',
    done: (g) => g.stats.shifts > 0,
    cta: 'Open Work',
    go: (open) => open('work'),
  },
  {
    title: 'Plan your first week',
    text: 'Open Goals & Profile to see this week’s goals and the road to your first $1,000. Then sleep when you run out of energy.',
    done: (g) => !!g.flags.goalsSeen,
    cta: 'Open Goals',
    go: (open) => open('goals'),
  },
];

export function TutorialCoach() {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const open = useOS((s) => s.open);
  const hiddenByShell = useOS((s) => s.overview || s.popover === 'start');
  const [collapsed, setCollapsed] = useState(false);
  const step = g?.tutorial.step ?? 0;
  const active = !!g?.tutorial.active;
  const cur = TUTORIAL_STEPS[step];
  const isDone = !!(g && cur && cur.done(g));
  // expand again whenever a new step starts
  useEffect(() => { setCollapsed(false); }, [step]);

  useEffect(() => {
    if (!active || !cur || !isDone) return;
    const t = setTimeout(() => {
      sfx('good');
      act((s) => {
        let st = s.tutorial.step;
        while (st < TUTORIAL_STEPS.length && TUTORIAL_STEPS[st].done(s)) st++;
        s.tutorial.step = st;
        if (st >= TUTORIAL_STEPS.length) {
          s.tutorial.active = false;
          s.flags.tutorialDone = s.time.day;
        }
      }, { quiet: true });
    }, 700);
    return () => clearTimeout(t);
  }, [active, cur, isDone, act]);

  if (!g || !active || !cur || hiddenByShell) return null;
  if (collapsed) {
    return (
      <button className="anim-pop absolute bottom-[58px] right-3 z-[9050] flex items-center gap-2 rounded-[6px] border border-line bg-base py-1.5 pl-2.5 pr-3 text-[12px] font-semibold text-fg shadow-xl hover:bg-surface" onClick={() => setCollapsed(false)} aria-label="Show getting started guide">
        <GraduationCap size={14} className="text-accent" /> Step {step + 1}/{TUTORIAL_STEPS.length}: {cur.title} <ChevronUp size={13} className="text-muted" />
      </button>
    );
  }
  return (
    <div className="anim-pop absolute bottom-[58px] right-3 z-[9050] w-[330px] overflow-hidden rounded-[8px] border border-line bg-base text-fg shadow-2xl">
      <div className="flex items-center gap-2 border-b border-line px-4 py-2" style={{ background: 'linear-gradient(var(--win-head), color-mix(in srgb, var(--win-head) 90%, black 10%))' }}>
        <GraduationCap size={16} className="text-accent" />
        <div className="flex-1 text-[12px] font-semibold">Getting started · {step + 1} of {TUTORIAL_STEPS.length}</div>
        <button className="rounded p-0.5 text-muted hover:bg-hover" onClick={() => setCollapsed(!collapsed)} aria-label="Collapse">{collapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button>
      </div>
      {!collapsed && (
        <div className="p-4">
          <div className="flex items-center gap-2 text-[15px] font-semibold">
            {isDone && <Check size={16} className="text-success" />} {cur.title}
          </div>
          <div className="mt-1 text-[12.5px] leading-relaxed text-muted">{cur.text}</div>
          <div className="mt-3 flex gap-1">
            {TUTORIAL_STEPS.map((_, i) => <div key={i} className="h-1 flex-1 rounded-full" style={{ background: i < step ? 'var(--accent)' : i === step ? 'color-mix(in srgb, var(--accent) 50%, transparent)' : 'var(--surface-2)' }} />)}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <button className="text-[11.5px] text-muted hover:text-fg" onClick={() => act((s) => { s.tutorial.active = false; s.flags.tutorialSkipped = true; }, { quiet: true })}>Skip tutorial</button>
            <button className="btn btn-primary btn-sm" onClick={() => { cur.go(open, g); setCollapsed(true); }}>{cur.cta}</button>
          </div>
        </div>
      )}
    </div>
  );
}
