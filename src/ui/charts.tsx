import { useMemo, useState } from 'react';

export function Sparkline({ data, w = 120, h = 32, color }: { data: number[]; w?: number; h?: number; color?: string }) {
  const path = useMemo(() => {
    if (data.length < 2) return '';
    const min = Math.min(...data);
    const max = Math.max(...data);
    const span = max - min || 1;
    return data.map((v, i) => `${i ? 'L' : 'M'}${((i / (data.length - 1)) * w).toFixed(1)},${(h - ((v - min) / span) * (h - 2) - 1).toFixed(1)}`).join(' ');
  }, [data, w, h]);
  const up = data.length > 1 && data[data.length - 1] >= data[0];
  const c = color ?? (up ? '#2fb873' : '#ef4f5f');
  return (
    <svg width={w} height={h} className="overflow-visible">
      <path d={path} fill="none" stroke={c} strokeWidth={1.6} strokeLinejoin="round" />
    </svg>
  );
}

export function LineChart({ data, labels, height = 180, color = 'var(--accent)', format = (v: number) => v.toFixed(2), grid = true, light = false }: { data: number[]; labels?: string[]; height?: number; color?: string; format?: (v: number) => string; grid?: boolean; light?: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const H = height;
  const pad = { l: 8, r: 8, t: 10, b: 18 };
  const { path, area, min, max } = useMemo(() => {
    if (data.length < 2) return { path: '', area: '', min: 0, max: 0 };
    const min = Math.min(...data);
    const max = Math.max(...data);
    const span = max - min || 1;
    const pts = data.map((v, i) => [pad.l + (i / (data.length - 1)) * (W - pad.l - pad.r), pad.t + (1 - (v - min) / span) * (H - pad.t - pad.b)] as const);
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const area = `${path} L${pts[pts.length - 1][0]},${H - pad.b} L${pts[0][0]},${H - pad.b}Z`;
    return { path, area, min, max };
  }, [data, H]);
  const id = useMemo(() => 'g' + Math.random().toString(36).slice(2), []);
  const textColor = light ? '#6b7280' : 'var(--muted)';
  return (
    <div className="relative w-full" style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full" onMouseLeave={() => setHover(null)} onMouseMove={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
        setHover(Math.max(0, Math.min(data.length - 1, i)));
      }}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.28" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {grid && [0.25, 0.5, 0.75].map((f) => <line key={f} x1={0} x2={W} y1={pad.t + f * (H - pad.t - pad.b)} y2={pad.t + f * (H - pad.t - pad.b)} stroke={light ? '#e5e7eb' : 'var(--line)'} strokeWidth={1} vectorEffect="non-scaling-stroke" />)}
        <path d={area} fill={`url(#${id})`} />
        <path d={path} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        {hover !== null && data.length > 1 && (
          <line x1={pad.l + (hover / (data.length - 1)) * (W - pad.l - pad.r)} x2={pad.l + (hover / (data.length - 1)) * (W - pad.l - pad.r)} y1={pad.t} y2={H - pad.b} stroke={textColor} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      <div className="pointer-events-none absolute left-2 top-1 text-[10px] tnum" style={{ color: textColor }}>{format(max)}</div>
      <div className="pointer-events-none absolute bottom-0 left-2 text-[10px] tnum" style={{ color: textColor }}>{format(min)}</div>
      {hover !== null && (
        <div className="pointer-events-none absolute right-2 top-1 rounded-md px-2 py-0.5 text-[11px] font-semibold tnum shadow" style={{ background: light ? '#111827' : 'var(--surface-2)', color: light ? '#fff' : 'var(--fg)' }}>
          {labels?.[hover] ? `${labels[hover]} · ` : ''}{format(data[hover])}
        </div>
      )}
    </div>
  );
}

export function Bars({ items, height = 120 }: { items: { label: string; value: number; color?: string }[]; height?: number }) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return (
    <div className="flex items-end gap-2" style={{ height }}>
      {items.map((it, i) => (
        <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
          <div className="w-full rounded-t-md" style={{ height: `${(Math.abs(it.value) / max) * (height - 20)}px`, background: it.color ?? 'var(--accent)', opacity: it.value < 0 ? 0.5 : 1 }} />
          <div className="truncate text-[10px] text-muted">{it.label}</div>
        </div>
      ))}
    </div>
  );
}

export function Donut({ parts, size = 120 }: { parts: { value: number; color: string; label: string }[]; size?: number }) {
  const total = parts.reduce((t, p) => t + Math.max(0, p.value), 0) || 1;
  let acc = 0;
  const r = 40;
  const c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="14" />
      {parts.filter((p) => p.value > 0).map((p, i) => {
        const len = (p.value / total) * c;
        const el = <circle key={i} cx="50" cy="50" r={r} fill="none" stroke={p.color} strokeWidth="14" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-acc} transform="rotate(-90 50 50)" />;
        acc += len;
        return el;
      })}
    </svg>
  );
}
