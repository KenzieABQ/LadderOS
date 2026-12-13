import { useMemo } from 'react';
import { seeded } from '../../engine/rng';
import { parseDrawing, DrawingSvg } from '../canvas/drawing';

/** Generated photo art. The file's content names the scene; the id seeds the details. */
export function PhotoArt({ scene, seed, className = '' }: { scene: string; seed: string; className?: string }) {
  const r = useMemo(() => seeded('photo', seed), [seed]);
  const kind = scene.split(':')[0];
  if (kind === 'drawing') {
    const d = parseDrawing(scene);
    if (d) return <DrawingSvg d={d} className={className} />;
  }
  const id = `p${seed.replace(/\W/g, '')}`;
  if (kind === 'sunset' || kind === 'harbour') {
    const boats = Array.from({ length: 4 }, () => ({ x: r.float(30, 370), s: r.float(0.6, 1.2) }));
    return (
      <svg viewBox="0 0 400 260" className={className} preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={id + 's'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a1b4d" /><stop offset="0.5" stopColor="#ff7b54" /><stop offset="0.75" stopColor="#ffd56b" /></linearGradient>
          <linearGradient id={id + 'w'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9a6b" /><stop offset="1" stopColor="#1f2350" /></linearGradient>
        </defs>
        <rect width="400" height="170" fill={`url(#${id}s)`} />
        <circle cx={r.int(140, 260)} cy="160" r="34" fill="#ffe7a3" />
        <rect y="165" width="400" height="95" fill={`url(#${id}w)`} />
        {Array.from({ length: 14 }, (_, i) => <rect key={i} x={r.float(0, 380)} y={175 + i * 6} width={r.float(20, 80)} height="1.5" fill="#ffe7a3" opacity={0.5 - i * 0.03} />)}
        <path d="M0 165 L40 130 L60 150 L95 110 L130 150 L170 165 Z" fill="#1d1533" opacity="0.85" />
        <path d="M250 165 L280 140 L300 152 L340 120 L400 150 L400 165 Z" fill="#1d1533" opacity="0.85" />
        {boats.map((b, i) => <g key={i} transform={`translate(${b.x} 190) scale(${b.s})`}><path d="M-12 0 L12 0 L8 5 L-8 5 Z" fill="#14102a" /><path d="M0 0 L0 -18 L9 -3 Z" fill="#14102a" /></g>)}
      </svg>
    );
  }
  if (kind === 'graduation') {
    return (
      <svg viewBox="0 0 400 260" className={className} preserveAspectRatio="xMidYMid slice">
        <rect width="400" height="260" fill="#8fc6ff" />
        <rect y="170" width="400" height="90" fill="#5aa65a" />
        <rect x="120" y="70" width="160" height="100" fill="#e9dcc4" />
        {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={130 + i * 30} y="95" width="12" height="75" fill="#d3c3a6" />)}
        <path d="M110 70 L200 30 L290 70 Z" fill="#c9b48f" />
        {Array.from({ length: 12 }, (_, i) => {
          const x = r.float(20, 380); const y = r.float(20, 120); const rot = r.float(-40, 40);
          return <g key={i} transform={`translate(${x} ${y}) rotate(${rot})`}><rect x="-9" y="-2" width="18" height="4" fill="#1d1d2b" /><rect x="-4" y="1" width="8" height="5" fill="#1d1d2b" /><line x1="8" y1="0" x2="10" y2="9" stroke="#ffcc33" strokeWidth="1.2" /></g>;
        })}
        {[150, 190, 230].map((x, i) => <g key={i}><circle cx={x} cy="190" r="10" fill={['#f2c09b', '#a8735a', '#e0b18e'][i]} /><rect x={x - 13} y="200" width="26" height="40" rx="6" fill="#1d1d2b" /></g>)}
      </svg>
    );
  }
  if (kind === 'screenshot') {
    return (
      <svg viewBox="0 0 400 260" className={className}>
        <rect width="400" height="260" fill="#1d1f27" />
        <rect width="400" height="14" fill="#111217" />
        {Array.from({ length: 3 }, (_, i) => <rect key={i} x={r.int(10, 200)} y={r.int(24, 120)} width={r.int(120, 190)} height={r.int(80, 120)} rx="6" fill="#2b2e38" stroke="#3a3e4c" />)}
        <rect x="120" y="236" width="160" height="18" rx="9" fill="#2b2e38" />
      </svg>
    );
  }
  // abstract / city / food / anything else: layered seeded shapes
  const hue = r.int(0, 360);
  return (
    <svg viewBox="0 0 400 260" className={className} preserveAspectRatio="xMidYMid slice">
      <rect width="400" height="260" fill={`hsl(${hue} 45% 22%)`} />
      {Array.from({ length: 9 }, (_, i) => <circle key={i} cx={r.float(0, 400)} cy={r.float(0, 260)} r={r.float(20, 110)} fill={`hsl(${(hue + i * 25) % 360} 70% ${r.int(40, 65)}%)`} opacity={0.35} />)}
      {kind === 'city' && Array.from({ length: 18 }, (_, i) => <rect key={'b' + i} x={i * 23} y={260 - r.int(50, 170)} width="20" height="200" fill="#11131a" opacity="0.9" />)}
    </svg>
  );
}
