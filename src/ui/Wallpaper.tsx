import { useMemo } from 'react';
import { seeded } from '../engine/rng';

export const WALLPAPERS: { id: string; name: string; unlock?: string; flag?: string }[] = [
  { id: 'dunes', name: 'Dunes' },
  { id: 'paper', name: 'Paper Ladder' },
  { id: 'mono', name: 'Slate' },
  { id: 'ridge', name: 'Ridge' },
  { id: 'firstlight', name: 'First Light', unlock: '$1,000 net worth', flag: 'wp_firstlight' },
  { id: 'harbour', name: 'Harbour Night', unlock: '$25,000 net worth', flag: 'wp_harbour' },
  { id: 'aurora', name: 'Aurora', unlock: '$100,000 net worth', flag: 'wp_aurora' },
  { id: 'constellation', name: 'Constellation', unlock: '$10,000,000 net worth', flag: 'wp_constellation' },
];

function Stars({ n, seed, h = 600 }: { n: number; seed: string; h?: number }) {
  const stars = useMemo(() => {
    const r = seeded(seed);
    return Array.from({ length: n }, () => ({ x: r.float(0, 1600), y: r.float(0, h), s: r.float(0.4, 1.6), o: r.float(0.3, 1) }));
  }, [n, seed, h]);
  return (
    <g>
      {stars.map((st, i) => (
        <circle key={i} cx={st.x} cy={st.y} r={st.s} fill="#fff" opacity={st.o} />
      ))}
    </g>
  );
}

function Skyline() {
  const b = useMemo(() => {
    const r = seeded('skyline');
    const out: { x: number; w: number; h: number; lights: { x: number; y: number }[] }[] = [];
    let x = 0;
    while (x < 1600) {
      const w = r.int(40, 110);
      const h = r.int(80, 330);
      const lights: { x: number; y: number }[] = [];
      for (let yy = 900 - h + 14; yy < 880; yy += 16) for (let xx = x + 8; xx < x + w - 8; xx += 12) if (r.chance(0.22)) lights.push({ x: xx, y: yy });
      out.push({ x, w, h, lights });
      x += w + r.int(2, 14);
    }
    return out;
  }, []);
  return (
    <g>
      {b.map((bb, i) => (
        <g key={i}>
          <rect x={bb.x} y={900 - bb.h} width={bb.w} height={bb.h} fill="#0b1020" />
          {bb.lights.map((l, j) => (
            <rect key={j} x={l.x} y={l.y} width={5} height={7} fill="#ffcf73" opacity={0.85} />
          ))}
        </g>
      ))}
    </g>
  );
}

export function Wallpaper({ id, className = '' }: { id: string; className?: string }) {
  const common = { viewBox: '0 0 1600 1000', preserveAspectRatio: 'xMidYMid slice' as const, className: `absolute inset-0 h-full w-full ${className}` };
  switch (id) {
    case 'paper':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id="pp" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f3efe6" />
              <stop offset="1" stopColor="#e3ddd0" />
            </linearGradient>
          </defs>
          <rect width="1600" height="1000" fill="url(#pp)" />
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i} transform={`translate(${120 + i * 170} ${120 + (i % 3) * 60}) rotate(-12)`} opacity={0.18}>
              <line x1="0" y1="0" x2="0" y2="620" stroke="#8a7a5c" strokeWidth="6" strokeLinecap="round" />
              <line x1="60" y1="0" x2="60" y2="620" stroke="#8a7a5c" strokeWidth="6" strokeLinecap="round" />
              {Array.from({ length: 10 }, (_, k) => (
                <line key={k} x1="0" y1={30 + k * 60} x2="60" y2={30 + k * 60} stroke="#8a7a5c" strokeWidth="5" strokeLinecap="round" />
              ))}
            </g>
          ))}
        </svg>
      );
    case 'mono':
      return (
        <svg {...common}>
          <defs>
            <radialGradient id="mg" cx="0.3" cy="0.2" r="1">
              <stop offset="0" stopColor="#3a3d4a" />
              <stop offset="1" stopColor="#121318" />
            </radialGradient>
          </defs>
          <rect width="1600" height="1000" fill="url(#mg)" />
        </svg>
      );
    case 'ridge':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffb38a" />
              <stop offset="0.45" stopColor="#c76a8a" />
              <stop offset="1" stopColor="#3b2a5c" />
            </linearGradient>
          </defs>
          <rect width="1600" height="1000" fill="url(#rg)" />
          <circle cx="1120" cy="380" r="90" fill="#ffe2b8" opacity="0.85" />
          <path d="M0 640 L180 520 L320 600 L520 430 L700 560 L880 470 L1060 580 L1260 450 L1420 540 L1600 470 L1600 1000 L0 1000Z" fill="#5a3a6e" opacity="0.8" />
          <path d="M0 740 L240 620 L420 700 L640 590 L860 690 L1100 600 L1320 700 L1600 620 L1600 1000 L0 1000Z" fill="#3a2550" />
          <path d="M0 850 L300 760 L600 830 L900 760 L1200 840 L1600 770 L1600 1000 L0 1000Z" fill="#24173a" />
        </svg>
      );
    case 'firstlight':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1d2b64" />
              <stop offset="0.55" stopColor="#f8a07e" />
              <stop offset="1" stopColor="#ffd8a6" />
            </linearGradient>
            <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" stopColor="#fff6d8" />
              <stop offset="1" stopColor="#fff6d8" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="1600" height="1000" fill="url(#fl)" />
          <circle cx="800" cy="720" r="260" fill="url(#sun)" />
          <circle cx="800" cy="720" r="80" fill="#fff3d0" />
          <path d="M0 760 Q400 640 800 720 T1600 700 L1600 1000 L0 1000Z" fill="#6b4a5e" />
          <path d="M0 840 Q500 760 900 830 T1600 800 L1600 1000 L0 1000Z" fill="#3e2c40" />
        </svg>
      );
    case 'harbour':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id="hb" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#070b1a" />
              <stop offset="0.7" stopColor="#1b2350" />
              <stop offset="1" stopColor="#2d2a5e" />
            </linearGradient>
            <linearGradient id="wt" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#141a3a" />
              <stop offset="1" stopColor="#05070f" />
            </linearGradient>
          </defs>
          <rect width="1600" height="1000" fill="url(#hb)" />
          <Stars n={160} seed="harbour" h={520} />
          <circle cx="1300" cy="180" r="46" fill="#f4f1e0" opacity="0.92" />
          <Skyline />
          <rect y="900" width="1600" height="100" fill="url(#wt)" />
          {Array.from({ length: 40 }, (_, i) => (
            <rect key={i} x={(i * 97) % 1600} y={915 + (i % 5) * 16} width={40 + (i % 4) * 20} height={2} fill="#ffcf73" opacity={0.25} />
          ))}
        </svg>
      );
    case 'aurora':
      return (
        <svg {...common}>
          <defs>
            <linearGradient id="au" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#030712" />
              <stop offset="1" stopColor="#0b1f2e" />
            </linearGradient>
            <filter id="blur"><feGaussianBlur stdDeviation="40" /></filter>
          </defs>
          <rect width="1600" height="1000" fill="url(#au)" />
          <Stars n={220} seed="aurora" h={700} />
          <g filter="url(#blur)" opacity="0.85">
            <path d="M-100 420 C 300 200, 600 520, 900 300 S 1500 260, 1700 380 L1700 520 C 1400 420, 1100 600, 800 460 S 200 540, -100 560Z" fill="#22e3a8" opacity="0.55" />
            <path d="M-100 300 C 400 120, 700 360, 1000 200 S 1500 160, 1700 240 L1700 330 C 1300 300, 1000 420, 700 330 S 200 360, -100 400Z" fill="#7c5cff" opacity="0.45" />
          </g>
          <path d="M0 860 L200 780 L360 830 L560 740 L760 820 L980 760 L1200 830 L1400 770 L1600 820 L1600 1000 L0 1000Z" fill="#02060c" />
        </svg>
      );
    case 'constellation':
      return (
        <svg {...common}>
          <rect width="1600" height="1000" fill="#04040c" />
          <Stars n={340} seed="constellation" h={1000} />
          <g stroke="#9fb4ff" strokeWidth="1.2" opacity="0.5" fill="none">
            <polyline points="300,200 380,260 460,230 540,320 620,300" />
            <polyline points="1000,600 1080,560 1160,620 1220,540 1300,580 1360,500" />
            <polyline points="700,120 760,180 840,150 900,220" />
          </g>
        </svg>
      );
    case 'dunes':
    default:
      return (
        <svg {...common}>
          <defs>
            <linearGradient id="dn" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#2b1c5a" />
              <stop offset="0.5" stopColor="#4a2f8c" />
              <stop offset="1" stopColor="#0e6b74" />
            </linearGradient>
            <linearGradient id="d1" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8b6cff" />
              <stop offset="1" stopColor="#22c3a6" />
            </linearGradient>
          </defs>
          <rect width="1600" height="1000" fill="url(#dn)" />
          <circle cx="1240" cy="260" r="180" fill="#ffffff" opacity="0.05" />
          <path d="M0 620 C 300 520, 600 700, 900 600 S 1400 480, 1600 560 L1600 1000 L0 1000Z" fill="url(#d1)" opacity="0.28" />
          <path d="M0 720 C 350 640, 700 800, 1000 700 S 1450 640, 1600 690 L1600 1000 L0 1000Z" fill="#1b1240" opacity="0.55" />
          <path d="M0 820 C 400 760, 800 900, 1200 800 S 1500 780, 1600 800 L1600 1000 L0 1000Z" fill="#0e0a24" opacity="0.8" />
        </svg>
      );
  }
}
