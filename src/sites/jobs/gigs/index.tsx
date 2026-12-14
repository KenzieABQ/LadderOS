import { useEffect, useRef, useState } from 'react';
import { useGame } from '../../../store/game';
import { GIGS } from '../../../config/economy';
import { SKILLS } from '../../../config/skills';
import { finishGig, abandonGig, gigRating } from '../../../engine/work';
import { sfx } from '../../../os/sound';
import { A } from '../../kit';
import { Star } from './icons';
import { QS, Pill, type GigProps } from './common';
import { DeliveryGig } from './Delivery';
import { MovingGig } from './Moving';
import { DogWalkGig } from './DogWalk';
import { SurveyGig } from './Survey';
import { FlyersGig } from './Flyers';
import { TutorGig } from './Tutor';
import { PcFixGig } from './PcFix';
import { BooksGig } from './Books';

export const GIG_GAMES: Record<string, { title: string; how: string; C: (p: GigProps) => React.ReactNode }> = {
  gig_delivery: { title: 'Lunch rush', how: 'Plan the order of five drops so every meal arrives before its deadline. Shorter routes earn a bit more.', C: DeliveryGig },
  gig_moving: { title: 'Load the van', how: 'Fit every piece of furniture into the van. Rotate pieces to make them fit. A perfect fit always exists.', C: MovingGig },
  gig_dogwalk: { title: 'Group walk', how: 'Four dogs, four leads. Rein in dogs before they bolt, don’t yank calm ones, and bag up after them in time.', C: DogWalkGig },
  gig_survey: { title: 'Street survey', how: 'Read each passer-by and choose the pitch that gets a yes. Busy people always say no.', C: SurveyGig },
  gig_flyers: { title: 'Flyer round', how: 'Post through every letterbox as the street goes by. Flats need one per box. Respect “No junk mail” signs.', C: FlyersGig },
  gig_tutor: { title: 'Proofread with your student', how: 'Find the one wrong word in each sentence, or confirm it is correct. Mistakes cost time.', C: TutorGig },
  gig_pcfix: { title: 'Laptop rescue', how: 'Run checks to find each fault, then apply one fix. Checks cost time; wrong fixes fail the job.', C: PcFixGig },
  gig_books: { title: 'Shoebox of receipts', how: 'File each receipt. Keep personal spending out and catch receipts that were scanned twice.', C: BooksGig },
};

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((k) => {
        const fill = Math.max(0, Math.min(1, value - (k - 1)));
        return (
          <span key={k} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} color="#d6d0e6" className="absolute left-0 top-0" />
            <span className="absolute left-0 top-0 overflow-hidden" style={{ width: `${fill * 100}%` }}><Star size={size} color="#f59e0b" /></span>
          </span>
        );
      })}
    </span>
  );
}

/** Plays the gig in progress. Leaving mid-task is a no-show: no pay and a rating hit. */
export function GigRunner({ offerId, go }: { offerId: string; go: (u: string) => void }) {
  const g = useGame((s) => s.game!);
  const act = useGame((s) => s.act);
  const active = g.gig?.active;
  const [stage, setStage] = useState<'intro' | 'play' | 'result'>('intro');
  const [res, setRes] = useState<{ score: number; total: number; tip: number; stars: number; msg: string } | null>(null);
  const live = useRef(stage);
  live.current = stage;
  const mine = active && active.offerId === offerId;
  useEffect(() => () => {
    if (live.current === 'play' && useGame.getState().game?.gig?.active?.offerId === offerId) useGame.getState().act((s) => abandonGig(s));
  }, [offerId]);

  if (!mine && stage !== 'result') {
    return (
      <div className="mx-auto max-w-[620px] px-5 py-12 text-center">
        <div className="text-[20px] font-black">This gig isn’t running.</div>
        <div className="mt-1 text-[13.5px] text-black/60">It was finished, abandoned or never taken. Today’s board shows what is still open.</div>
        <A to="/" go={go} className="mt-4 inline-block rounded-full px-5 py-2 text-[13.5px] font-black" style={{ background: QS.Y, color: QS.ink }}>Back to gigs</A>
      </div>
    );
  }
  const meta = GIGS.find((x) => x.id === (active?.gigId ?? ''));
  const game = GIG_GAMES[active?.gigId ?? ''];
  const done = (score: number) => {
    const r = act((s) => finishGig(s, score));
    setRes({ score, total: Number(r.data?.total ?? 0), tip: Number(r.data?.tip ?? 0), stars: Number(r.data?.stars ?? 1), msg: r.message });
    setStage('result');
    sfx(score >= 0.8 ? 'level' : score >= 0.4 ? 'coin' : 'bad');
  };

  if (stage === 'play' && game && active) {
    const C = game.C;
    return <div className="mx-auto max-w-[1000px]" style={{ minHeight: 560 }}><C seed={active.seed} level={g.skills[meta!.skill].level} onDone={done} /></div>;
  }
  if (stage === 'result' && res) {
    const rating = gigRating(g);
    const tone = res.score >= 0.7 ? QS.good : res.score >= 0.4 ? '#d97706' : QS.bad;
    return (
      <div className="mx-auto max-w-[520px] px-5 py-10">
        <div className="rounded-3xl bg-white p-7 text-center shadow-sm">
          <div className="text-[12px] font-black uppercase tracking-wide text-black/45">Client review</div>
          <div className="mt-2 flex justify-center"><Stars value={res.stars} size={30} /></div>
          <div className="mt-2 text-[40px] font-black tabular-nums" style={{ color: tone }}>{Math.round(res.score * 100)}<span className="text-[18px] text-black/40">/100</span></div>
          <div className="text-[15px] font-black">{res.score >= 0.85 ? 'Brilliant work. They tipped you.' : res.score >= 0.65 ? 'Good job.' : res.score >= 0.4 ? 'It got done, just about.' : 'The client was not happy.'}</div>
          <div className="mt-3 text-[28px] font-black" style={{ color: QS.C }}>+${res.total.toFixed(2)}</div>
          {res.tip > 0 && <div className="text-[12.5px] font-bold text-[#15803d]">includes a ${res.tip.toFixed(2)} tip</div>}
          <div className="mt-3 text-[12.5px] text-black/55">Pay depends on how well you do: about 30% for turning up, the full rate for great work, and tips for excellent work.</div>
          {rating !== null && <div className="mt-3 flex items-center justify-center gap-2 text-[13px] font-bold">Your rating <Stars value={rating} /> {rating.toFixed(1)}</div>}
          <A to="/" go={go} className="mt-5 inline-block rounded-full px-6 py-2.5 text-[14px] font-black" style={{ background: QS.Y, color: QS.ink }}>Back to gigs</A>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-[560px] px-5 py-10">
      <div className="rounded-3xl bg-white p-7 shadow-sm">
        <div className="text-[12px] font-black uppercase tracking-wide text-black/45">{meta?.name} · for {active?.client}</div>
        <div className="mt-1 text-[26px] font-black">{game?.title}</div>
        <div className="mt-2 text-[14px] leading-relaxed text-black/70">{game?.how}</div>
        <div className="mt-4 rounded-2xl p-3 text-[12.5px]" style={{ background: QS.soft }}>
          <b>Before you start:</b> the clock runs once you begin. Closing the page or leaving mid-gig counts as a no-show: no pay and a 1-star review. Your {meta ? SKILLS[meta.skill].name : ''} level buys a little extra time.
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <A to="/" go={go} className="rounded-full px-4 py-2 text-[13px] font-black" style={{ color: QS.C }}>Later today</A>
          <Pill tone="go" onClick={() => { setStage('play'); sfx('click'); }}>Start the gig</Pill>
        </div>
      </div>
    </div>
  );
}
