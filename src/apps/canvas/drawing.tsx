/** Drawings from Canvas Studio are stored as vector strokes so they stay small in the save. */
export interface Stroke { c: string; w: number; p: number[] }
export interface Drawing { w: number; h: number; bg: string; s: Stroke[] }

export const DRAW_W = 640;
export const DRAW_H = 420;
export const MAX_POINTS = 12000;

export function parseDrawing(content: string | undefined): Drawing | null {
  if (!content?.startsWith('drawing:')) return null;
  try {
    const d = JSON.parse(content.slice(8)) as Drawing;
    return Array.isArray(d.s) ? d : null;
  } catch {
    return null;
  }
}

export const encodeDrawing = (d: Drawing) => 'drawing:' + JSON.stringify(d);

export function strokePath(st: Stroke) {
  const p = st.p;
  if (p.length < 2) return '';
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length; i += 2) d += `L${p[i]} ${p[i + 1]}`;
  if (p.length === 2) d += `L${p[0] + 0.1} ${p[1]}`;
  return d;
}

export function DrawingSvg({ d, className = '' }: { d: Drawing; className?: string }) {
  return (
    <svg viewBox={`0 0 ${d.w} ${d.h}`} className={className} preserveAspectRatio="xMidYMid meet">
      <rect width={d.w} height={d.h} fill={d.bg} />
      {d.s.map((st, i) => <path key={i} d={strokePath(st)} stroke={st.c} strokeWidth={st.w} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
    </svg>
  );
}
