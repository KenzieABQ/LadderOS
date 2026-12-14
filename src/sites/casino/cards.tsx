// Playing cards for the table games (Gull 21, Gull Baccarat, Hi-Lo).
import { PiBirdFill } from 'react-icons/pi';
import type { Card } from '../../engine/casino/games';

export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function PlayCard({ c, hidden = false, size = 1, back = '#7f1d1d' }: { c?: Card | null; hidden?: boolean; size?: number; back?: string }) {
  const w = 74 * size;
  const h = 104 * size;
  if (hidden || !c) {
    return (
      <div className="flex items-center justify-center rounded-lg border-2 border-white/80 shadow-lg" style={{ width: w, height: h, background: `repeating-linear-gradient(45deg,${back},${back} 6px,rgba(255,255,255,.12) 6px,rgba(255,255,255,.12) 12px)` }}>
        <PiBirdFill size={26 * size} color="#fde68a" />
      </div>
    );
  }
  const red = c.suit === 1 || c.suit === 2;
  return (
    <div className="relative rounded-lg bg-white shadow-lg [animation:dealIn_.25s_ease-out]" style={{ width: w, height: h, color: red ? '#c81e1e' : '#111' }}>
      <div className="absolute left-1.5 top-1 font-bold leading-none" style={{ fontSize: 16 * size }}>{RANKS[c.rank]}<div style={{ fontSize: 14 * size }}>{SUITS[c.suit]}</div></div>
      <div className="flex h-full items-center justify-center" style={{ fontSize: 34 * size }}>{SUITS[c.suit]}</div>
      <div className="absolute bottom-1 right-1.5 rotate-180 font-bold leading-none" style={{ fontSize: 16 * size }}>{RANKS[c.rank]}<div style={{ fontSize: 14 * size }}>{SUITS[c.suit]}</div></div>
    </div>
  );
}

export const CHIP_COLORS: Record<number, [string, string]> = { 1: ['#e5e7eb', '#111'], 5: ['#dc2626', '#fff'], 10: ['#2563eb', '#fff'], 25: ['#16a34a', '#fff'], 100: ['#111827', '#fde68a'] };

export function Chip({ v, active = false, onClick, size = 40 }: { v: number; active?: boolean; onClick?: () => void; size?: number }) {
  const [bg, fg] = CHIP_COLORS[v] ?? ['#7c3aed', '#fff'];
  return (
    <button onClick={onClick} className={`flex shrink-0 items-center justify-center rounded-full border-[3px] border-dashed font-black transition ${active ? 'scale-110 ring-2 ring-white/80' : 'opacity-80 hover:opacity-100'}`}
      style={{ width: size, height: size, background: bg, color: fg, borderColor: 'rgba(255,255,255,.85)', fontSize: size * 0.3 }}>
      {v}
    </button>
  );
}
