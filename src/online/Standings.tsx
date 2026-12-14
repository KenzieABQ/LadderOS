// Standings, race chart and team totals for an online match. Used by the in-game match page
// (ladderleague.live) and by the public standings page that runs outside the game.
import { useMemo, useRef, useState } from 'react';
import type { PublicPlayer, RoomView } from './api';

/** Fixed series order (checked for colour-blind separation); colours follow the player, never their rank. */
const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const OTHER = '#a3a3a3';
const INK = '#191919';
const INK2 = '#666666';
const GRID = '#e7e7e7';
const AXIS = '#c2c2c2';

export function playerColor(view: RoomView, id: string): string {
  const i = view.players.findIndex((p) => p.id === id);
  return i >= 0 && i < SERIES.length ? SERIES[i] : OTHER;
}

export const money = (n: number) => (n < 0 ? '−' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US');
export const moneyShort = (n: number) => {
  const a = Math.abs(n);
  const s = a >= 1e6 ? `${(a / 1e6).toFixed(a >= 1e7 ? 0 : 1)}M` : a >= 1e4 ? `${Math.round(a / 1e3)}k` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}k` : `${Math.round(a)}`;
  return (n < 0 ? '−$' : '$') + s;
};

/** Ranked by the final score once a player is done, otherwise by the score on the shared day. */
export function ranked(view: RoomView): PublicPlayer[] {
  return [...view.players].sort((a, b) => (b.final ?? b.atCommon) - (a.final ?? a.atCommon) || b.score - a.score);
}

export function ago(ms: number): string {
  const m = Math.round(ms / 60000);
  if (m < 2) return 'now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export function StandingsTable({ view, meId, font }: { view: RoomView; meId?: string; font?: string }) {
  const rows = ranked(view);
  const now = Date.now();
  return (
    <table className="w-full border-collapse text-[12.5px]" style={{ color: INK }}>
      <thead>
        <tr className="text-left text-[10.5px] uppercase tracking-wider" style={{ color: INK2, fontFamily: font }}>
          <th className="w-8 border-b py-1.5 pl-2 font-semibold" style={{ borderColor: AXIS }}>#</th>
          <th className="border-b py-1.5 font-semibold" style={{ borderColor: AXIS }}>Player</th>
          {view.room.mode === 'teams' && <th className="border-b py-1.5 font-semibold" style={{ borderColor: AXIS }}>Team</th>}
          <th className="border-b py-1.5 text-right font-semibold" style={{ borderColor: AXIS }}>{view.finished ? 'Final' : `Day ${view.commonDay}`}</th>
          <th className="hidden border-b py-1.5 pl-4 text-right font-semibold sm:table-cell" style={{ borderColor: AXIS }}>Now</th>
          <th className="hidden border-b py-1.5 pl-4 font-semibold md:table-cell" style={{ borderColor: AXIS }}>Job</th>
          <th className="border-b py-1.5 pl-4 pr-2 text-right font-semibold" style={{ borderColor: AXIS }}>Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((p, i) => {
          const me = p.id === meId;
          const idle = now - p.lastSeen > 10 * 60000;
          return (
            <tr key={p.id} style={{ background: me ? '#fff7d6' : i % 2 ? '#fafafa' : undefined }}>
              <td className="border-b py-1.5 pl-2 font-bold tabular-nums" style={{ borderColor: GRID }}>{i + 1}</td>
              <td className="border-b py-1.5" style={{ borderColor: GRID }}>
                <span className="mr-1.5 inline-block h-[10px] w-[10px] align-[-1px]" style={{ background: playerColor(view, p.id), borderRadius: 2 }} />
                <span className="font-semibold">{p.name}</span>
                {me && <span className="ml-1.5 text-[10.5px] font-bold uppercase" style={{ color: INK2 }}>you</span>}
              </td>
              {view.room.mode === 'teams' && <td className="border-b py-1.5" style={{ borderColor: GRID }}>{p.team}</td>}
              <td className="border-b py-1.5 text-right font-bold tabular-nums" style={{ borderColor: GRID }}>{money(p.final ?? p.atCommon)}</td>
              <td className="hidden border-b py-1.5 pl-4 text-right tabular-nums sm:table-cell" style={{ borderColor: GRID, color: INK2 }}>{money(p.score)}</td>
              <td className="hidden max-w-[220px] truncate border-b py-1.5 pl-4 md:table-cell" style={{ borderColor: GRID, color: INK2 }}>{p.title}{p.company ? `, ${p.company}` : ''}</td>
              <td className="border-b py-1.5 pl-4 pr-2 text-right text-[11.5px]" style={{ borderColor: GRID, color: INK2 }}>
                {p.finished ? 'Finished' : `Day ${p.day}`}{!p.finished && idle ? ` · seen ${ago(now - p.lastSeen)}` : ''}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function niceTicks(lo: number, hi: number, n = 4): number[] {
  const span = hi - lo || 1;
  const raw = span / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((x) => span / x <= n) ?? 10 * mag;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

/** One line per player over the in-game days, with a crosshair that lists everyone's score on a day. */
export function RaceChart({ view, meId, height = 260 }: { view: RoomView; meId?: string; height?: number }) {
  const W = 720;
  const H = height;
  const pad = { l: 56, r: 16, t: 24, b: 26 };
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  // the x axis grows with the race (with room ahead) so the first weeks are not squeezed into a corner
  const reached = Math.max(1, ...view.players.map((p) => p.chart.at(-1)?.[0] ?? 1));
  const end = Math.min(view.room.endDay, Math.max(14, Math.ceil(reached * 1.3)));
  const scoreOn = (p: PublicPlayer, d: number) => {
    // nobody has a score for a day they have not reached yet
    if (!p.chart.length || d > p.chart[p.chart.length - 1][0]) return null;
    let v: number | null = null;
    for (const [x, y] of p.chart) { if (x <= d) v = y; else break; }
    return v;
  };
  const { lo, hi, ticks } = useMemo(() => {
    const ys = view.players.flatMap((p) => p.chart.map(([, y]) => y));
    const lo0 = Math.min(0, ...ys);
    const hi0 = Math.max(100, ...ys);
    const t = niceTicks(lo0, hi0 * 1.05);
    return { lo: Math.min(lo0, t[0] ?? lo0), hi: Math.max(hi0 * 1.05, t.at(-1) ?? hi0), ticks: t };
  }, [view]);
  const x = (d: number) => pad.l + ((d - 1) / Math.max(1, end - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
  const days = niceTicks(1, end, 6).filter((d) => d >= 1 && Number.isInteger(d));
  const order = [...view.players].sort((a, b) => (a.id === meId ? 1 : 0) - (b.id === meId ? 1 : 0));
  const labelled = view.players.length <= 4;

  const onMove = (e: React.MouseEvent) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    const d = Math.round(1 + ((px - pad.l) / (W - pad.l - pad.r)) * (end - 1));
    setHover(d >= 1 && d <= end ? d : null);
  };
  const tip = hover ? view.players.map((p) => ({ p, v: scoreOn(p, hover) })).filter((r) => r.v !== null).sort((a, b) => b.v! - a.v!) : [];

  return (
    <div className="relative select-none">
      <div className="mb-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px]" style={{ color: INK2 }}>
        {view.players.map((p) => (
          <span key={p.id} className="inline-flex items-center gap-1"><span className="inline-block h-[3px] w-[14px]" style={{ background: playerColor(view, p.id) }} />{p.name}{p.id === meId ? ' (you)' : ''}</span>
        ))}
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label="Score of every player by in-game day" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <rect x={0} y={0} width={W} height={H} fill="#ffffff" />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? AXIS : GRID} strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 3.5} textAnchor="end" fontSize={10.5} fill={INK2}>{moneyShort(t)}</text>
          </g>
        ))}
        {days.map((d) => <text key={d} x={x(d)} y={H - 8} textAnchor="middle" fontSize={10.5} fill={INK2}>Day {d}</text>)}
        {end === view.room.endDay && (
          <g>
            <line x1={x(end)} x2={x(end)} y1={pad.t} y2={H - pad.b} stroke={INK} strokeWidth={1.5} />
            <text x={x(end)} y={pad.t - 8} textAnchor="end" fontSize={10} fill={INK}>finish</text>
          </g>
        )}
        {view.commonDay > 1 && view.commonDay < end && (
          <g>
            <line x1={x(view.commonDay)} x2={x(view.commonDay)} y1={pad.t} y2={H - pad.b} stroke={INK2} strokeDasharray="3 3" strokeWidth={1} />
            <text x={x(view.commonDay)} y={pad.t - 8} textAnchor="middle" fontSize={10} fill={INK2}>day {view.commonDay}: everyone is here</text>
          </g>
        )}
        {order.map((p) => {
          if (!p.chart.length) return null;
          const pts = p.chart.map(([d, v]) => `${x(d).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
          const [ld, lv] = p.chart[p.chart.length - 1];
          const c = playerColor(view, p.id);
          return (
            <g key={p.id}>
              <polyline points={pts} fill="none" stroke="#ffffff" strokeWidth={p.id === meId ? 5 : 4} strokeLinejoin="round" />
              <polyline points={pts} fill="none" stroke={c} strokeWidth={p.id === meId ? 3 : 2} strokeLinejoin="round" strokeLinecap="round" />
              <circle cx={x(ld)} cy={y(lv)} r={4} fill={c} stroke="#ffffff" strokeWidth={2} />
              {labelled && <text x={Math.min(x(ld) + 7, W - pad.r - 4)} y={y(lv) - 6} fontSize={10.5} fill={INK} textAnchor={x(ld) > W - 90 ? 'end' : 'start'}>{p.name}</text>}
            </g>
          );
        })}
        {hover && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke={INK} strokeWidth={1} opacity={0.5} />
            {tip.map(({ p, v }) => <circle key={p.id} cx={x(hover)} cy={y(v!)} r={4} fill={playerColor(view, p.id)} stroke="#ffffff" strokeWidth={2} />)}
          </g>
        )}
      </svg>
      {hover && tip.length > 0 && (
        <div className="pointer-events-none absolute top-8 z-10 min-w-[160px] border bg-white px-2.5 py-1.5 text-[11.5px] shadow-md" style={{ borderColor: AXIS, left: `${Math.min(70, Math.max(8, (x(hover) / W) * 100 + 2))}%`, color: INK }}>
          <div className="mb-1 font-bold">Day {hover}</div>
          {tip.map(({ p, v }) => (
            <div key={p.id} className="flex items-center gap-1.5">
              <span className="inline-block h-[8px] w-[8px]" style={{ background: playerColor(view, p.id), borderRadius: 2 }} />
              <span className="flex-1">{p.name}</span>
              <span className="tabular-nums font-semibold">{money(v!)}</span>
            </div>
          ))}
        </div>
      )}
      {view.players.every((p) => p.chart.length < 2) && <div className="absolute inset-0 top-6 flex items-center justify-center text-[12px]" style={{ color: INK2 }}>The chart fills in as players finish their days.</div>}
    </div>
  );
}

export function TeamTotals({ view }: { view: RoomView }) {
  if (view.room.mode !== 'teams' || !view.teams.length) return null;
  const playing = view.teams.filter((t) => t.members > 0);
  const lo = Math.min(0, ...view.teams.map((t) => t.score));
  const hi = Math.max(0, ...view.teams.map((t) => t.score));
  const span = hi - lo || 1;
  const zero = ((0 - lo) / span) * 100;
  const lead = [...playing].sort((a, b) => b.score - a.score)[0];
  return (
    <div className="space-y-2.5">
      {view.teams.map((t) => {
        const left = Math.min(zero, ((t.score - lo) / span) * 100);
        const width = Math.abs(t.score) / span * 100;
        return (
          <div key={t.name}>
            <div className="mb-0.5 flex items-baseline justify-between text-[12px]" style={{ color: INK }}>
              <span className="font-bold">{t.name} <span className="font-normal" style={{ color: INK2 }}>· {t.members ? `${t.members} ${t.members === 1 ? 'player' : 'players'}` : 'nobody yet'}</span>{t === lead && playing.length > 1 && <span className="ml-1.5 text-[10.5px] font-bold uppercase" style={{ color: INK2 }}>leads</span>}</span>
              <span className="font-bold tabular-nums">{t.members ? money(t.score) : '—'}</span>
            </div>
            <div className="relative h-[10px] w-full" style={{ background: '#f1f1f1' }}>
              {t.members > 0 && <div className="absolute top-0 h-full" style={{ left: `${left}%`, width: `${Math.max(0.6, width)}%`, background: t === lead ? '#1d2a44' : '#7b8496' }} />}
              {lo < 0 && <div className="absolute -top-[2px] h-[14px] w-px" style={{ left: `${zero}%`, background: AXIS }} />}
            </div>
          </div>
        );
      })}
      <div className="text-[11px]" style={{ color: INK2 }}>Team score = the sum of its players on day {view.commonDay}.{lo < 0 ? ' Bars start at $0; debts pull them left.' : ''}</div>
    </div>
  );
}
