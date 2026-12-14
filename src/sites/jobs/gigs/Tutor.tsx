// Tutoring: proofread the student's sentences. Click the wrong word, or mark the sentence correct.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Book, Check } from './icons';
import { seeded } from '../../../engine/rng';
import { GigFrame, Pill, QS, clamp01, skillTime, useGigTimer, type GigProps } from './common';

// {right|wrong}: the slot the student may get wrong
const LINES = [
  '{Their|There} flat is at the end of the road.',
  'I think {it’s|its} going to rain later.',
  'The dog wagged {its|it’s} tail at the postman.',
  '{You’re|Your} going to need a coat today.',
  'Is this {your|you’re} bag on the chair?',
  'She is taller {than|then} her brother.',
  'We ate dinner and {then|than} watched a film.',
  'Did the weather {affect|effect} your plans?',
  'The new rule had a big {effect|affect} on prices.',
  'Try not to {lose|loose} your keys again.',
  '{Whose|Who’s} coat is hanging by the door?',
  '{Who’s|Whose} coming to the party on Friday?',
  'I would {have|of} called if I had known.',
  'There were {fewer|less} people than last year.',
  'The soup is {too|to} hot to eat right now.',
  'We walked {to|too} the market on Saturday.',
  '{They’re|Their} arriving at six this evening.',
  'Put the boxes over {there|their} by the door.',
  'You should {have|of} asked the teacher first.',
  'Please {accept|except} my apology for being late.',
  'Everyone came to the match {except|accept} Sam.',
  'I need some {advice|advise} about my essay.',
  'The {principal|principle} gave a speech at assembly.',
  'It is {quite|quiet} cold this morning.',
  'The library is very {quiet|quite} on Sundays.',
  'Could you {lend|borrow} me a pencil, please?',
  'The team {were|where} happy with the result.',
  'She {passed|past} the exam with top marks.',
  'We drove {past|passed} the old cinema.',
];

export function TutorGig({ seed, level, onDone }: GigProps) {
  const total = 48 + skillTime(level);
  const count = 10;
  const items = useMemo(() => {
    const r = seeded(seed, 'tutor');
    return r.shuffle(LINES.slice()).slice(0, count).map((line) => {
      const m = line.match(/\{([^|}]+)\|([^}]+)\}/)!;
      const wrong = r.chance(0.72);
      const word = wrong ? m[2] : m[1];
      const text = line.replace(m[0], `\u0001${word}\u0001`);
      const tokens = text.split(' ');
      const bad = wrong ? tokens.findIndex((t) => t.includes('\u0001')) : -1;
      return { tokens: tokens.map((t) => t.replace(/\u0001/g, '')), bad, fix: m[1] };
    });
  }, [seed]);
  const [i, setI] = useState(0);
  const [right, setRight] = useState(0);
  const [last, setLast] = useState<{ good: boolean; text: string } | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const done = useRef(false);

  const finish = (r = right) => {
    if (done.current) return;
    done.current = true;
    timer.stop();
    onDone(clamp01(r / count));
  };
  const timer = useGigTimer(total, () => finish());
  const answer = (tok: number) => {
    if (pick !== null || done.current) return;
    const it = items[i];
    const good = tok === it.bad;
    const r = right + (good ? 1 : 0);
    setRight(r);
    setPick(tok);
    setLast({ good, text: good ? (it.bad < 0 ? 'Right, no mistakes.' : `Right: should be “${it.fix}”.`) : it.bad < 0 ? 'That sentence was fine.' : `Missed it: “${it.tokens[it.bad].replace(/[.,?!]/g, '')}” should be “${it.fix}”.` });
    timer.lose(good ? 0 : 2);
    setTimeout(() => {
      setPick(null);
      if (i + 1 >= count) finish(r);
      else setI(i + 1);
    }, good ? 500 : 1100);
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter') answer(-1); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  const it = items[i];
  return (
    <GigFrame title="Proofread with your student" left={timer.left} total={total} progress={`${i + 1}/${count} · ${right} right`} hint="Each sentence has at most one mistake. Click the wrong word, or press “No mistakes” (Enter). A wrong call costs 2 seconds.">
      <div className="mx-auto max-w-[680px]">
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-[12px] font-black uppercase tracking-wide text-black/45"><Book size={14} color={QS.C} /> Homework, sentence {i + 1}</div>
          <div className="flex flex-wrap gap-x-1.5 gap-y-2 text-[22px] leading-snug" style={{ fontFamily: 'Georgia, serif' }}>
            {it.tokens.map((t, k) => {
              const show = pick !== null;
              const isBad = k === it.bad;
              const bg = show && isBad ? '#fee2e2' : show && k === pick && !isBad ? '#fde68a' : 'transparent';
              return <button key={k} onClick={() => answer(k)} className="rounded-md px-1 hover:bg-[#efe7ff]" style={{ background: bg, textDecoration: show && isBad ? 'line-through' : undefined }}>{t}</button>;
            })}
          </div>
          <div className="mt-5 flex items-center gap-3">
            <Pill tone="go" onClick={() => answer(-1)} disabled={pick !== null}><span className="flex items-center gap-1.5"><Check size={13} /> No mistakes</span></Pill>
            {last && pick !== null && <span className={`text-[13.5px] font-bold ${last.good ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>{last.text}</span>}
          </div>
        </div>
        <div className="mt-3 flex gap-1">
          {items.map((_, k) => <div key={k} className="h-2 flex-1 rounded-full" style={{ background: k < i ? QS.C : k === i ? QS.Y : '#e9e3f7' }} />)}
        </div>
      </div>
    </GigFrame>
  );
}
