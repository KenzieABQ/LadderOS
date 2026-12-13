// Creative path: set up a design to match the client's brief.
import { useMemo, useState } from 'react';
import { Send } from 'lucide-react';
import { seeded } from '../../../engine/rng';
import { TaskFrame, useCountdown, clamp01, type TaskProps } from './common';

const OPTS = {
  font: [['serif', 'Classic serif', 'Georgia, serif'], ['sans', 'Clean sans', 'system-ui, sans-serif'], ['mono', 'Technical mono', 'ui-monospace, monospace'], ['round', 'Friendly rounded', '"Trebuchet MS", sans-serif']],
  palette: [['warm', 'Warm', '#e8743b', '#fff3e6'], ['cool', 'Cool', '#2f6fdd', '#e8f0ff'], ['mono', 'Black & white', '#111111', '#f4f4f4'], ['nature', 'Nature', '#2f8f4e', '#eaf6ec']],
  align: [['left', 'Left'], ['center', 'Centred'], ['right', 'Right']],
  weight: [['400', 'Light headline'], ['800', 'Bold headline']],
} as const;
type Key = keyof typeof OPTS;
const NAMES: Record<Key, string> = { font: 'Typeface', palette: 'Colours', align: 'Alignment', weight: 'Headline weight' };
const CLIENTS = ['Copperleaf Coffee', 'a yoga studio', 'a law firm', 'a robotics startup', 'a bakery', 'a bank', 'a music festival', 'a garden centre', 'a children’s museum'];
const HEADS = ['Grand opening', 'Summer sale', 'Now hiring', 'Meet the team', 'Fresh every day', 'Build the future'];

function phrase(k: Key, v: string) {
  const o = (OPTS[k] as readonly (readonly string[])[]).find((x) => x[0] === v)!;
  return k === 'font' ? `${o[1].toLowerCase()} type` : k === 'palette' ? `${o[1].toLowerCase()} colours` : k === 'align' ? `${o[1].toLowerCase()} text` : o[1].toLowerCase();
}

export function BriefTask({ rank, seed, onDone }: TaskProps) {
  const rounds = 3 + Math.floor(rank / 2);
  const keys: Key[] = rank >= 2 ? ['font', 'palette', 'align', 'weight'] : ['font', 'palette', 'align'];
  const total = 50 + rank * 12;
  const briefs = useMemo(() => {
    const r = seeded(seed, 'brief');
    return Array.from({ length: rounds }, () => ({
      client: r.pick(CLIENTS),
      head: r.pick(HEADS),
      want: Object.fromEntries(keys.map((k) => [k, r.pick(OPTS[k] as readonly (readonly string[])[])[0]])) as Record<Key, string>,
    }));
  }, [seed, rounds]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0);
  const [cur, setCur] = useState<Record<Key, string>>({ font: 'sans', palette: 'mono', align: 'left', weight: '400' });
  const [scores, setScores] = useState<number[]>([]);
  const [shown, setShown] = useState(false);
  const finish = (sc = scores) => onDone(clamp01(sc.reduce((a, b) => a + b, 0) / rounds));
  const left = useCountdown(total, () => finish());
  const b = briefs[i];
  const font = OPTS.font.find((x) => x[0] === cur.font)!;
  const pal = OPTS.palette.find((x) => x[0] === cur.palette)!;
  const submit = () => {
    const hit = keys.filter((k) => cur[k] === b.want[k]).length / keys.length;
    const sc = [...scores, hit];
    setScores(sc);
    setShown(true);
    setTimeout(() => { setShown(false); if (i + 1 >= rounds) finish(sc); else setI(i + 1); }, 1200);
  };
  return (
    <TaskFrame title="Client brief" left={left} total={total} progress={`Brief ${i + 1}/${rounds}`} hint="Read the brief, set every option to match, then send it to the client.">
      <div className="grid grid-cols-[1fr_300px] gap-4">
        <div>
          <div className="rounded-xl border border-line bg-surface p-3 text-[13.5px]"><b>Brief from {b.client}:</b> “A poster that says <i>{b.head}</i>. We want {keys.map((k) => phrase(k, b.want[k])).join(', ').replace(/, ([^,]*)$/, ' and $1')}.”</div>
          <div className="mt-3 flex aspect-[4/3] flex-col justify-center rounded-xl p-8 shadow-inner" style={{ background: pal[3], fontFamily: font[2], textAlign: cur.align as 'left' }}>
            <div className="text-[34px] leading-tight" style={{ color: pal[2], fontWeight: Number(cur.weight) }}>{b.head}</div>
            <div className="mt-2 text-[13px] opacity-70" style={{ color: pal[2] }}>{b.client} · this weekend</div>
          </div>
          {shown && <div className="mt-2 text-[13px] font-semibold">{keys.filter((k) => cur[k] === b.want[k]).length}/{keys.length} matched the brief</div>}
        </div>
        <div className="space-y-3">
          {keys.map((k) => (
            <div key={k}>
              <div className="mb-1 text-[12px] font-semibold uppercase text-muted">{NAMES[k]}</div>
              <div className="flex flex-wrap gap-1.5">
                {(OPTS[k] as readonly (readonly string[])[]).map((o) => (
                  <button key={o[0]} onClick={() => setCur({ ...cur, [k]: o[0] })} className={`rounded-lg border px-2.5 py-1.5 text-[12.5px] ${cur[k] === o[0] ? 'border-accent bg-accentsoft text-accent' : 'border-line hover:bg-hover'} ${shown ? (b.want[k] === o[0] ? 'ring-2 ring-success' : '') : ''}`}>{o[1]}</button>
                ))}
              </div>
            </div>
          ))}
          <button className="btn btn-primary w-full" disabled={shown} onClick={submit}><Send size={14} /> Send to client</button>
        </div>
      </div>
    </TaskFrame>
  );
}
