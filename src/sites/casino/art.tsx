// Tile artwork for every casino game, drawn in SVG so nothing is borrowed from a real casino or game studio.
// Each picture is 300 × 400; the tile puts the game's name on top of it.
import type { ReactNode } from 'react';

export type ArtId =
  | 'slots' | 'blackjack' | 'roulette' | 'scratch' | 'keno' | 'wheel' | 'baccarat'
  | 'kite' | 'dice' | 'pegfall' | 'mines' | 'limbo' | 'hilo';

const Frame = ({ id, from, to, children, glow = '#ffffff' }: { id: string; from: string; to: string; children: ReactNode; glow?: string }) => (
  <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
    <defs>
      <linearGradient id={`bg-${id}`} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
      <radialGradient id={`gl-${id}`} cx="0.5" cy="0.38" r="0.55"><stop offset="0" stopColor={glow} stopOpacity="0.35" /><stop offset="1" stopColor={glow} stopOpacity="0" /></radialGradient>
    </defs>
    <rect width="300" height="400" fill={`url(#bg-${id})`} />
    <rect width="300" height="400" fill={`url(#gl-${id})`} />
    {children}
  </svg>
);

const rays = (cx: number, cy: number, n: number, color: string, op = 0.08) =>
  [...Array(n)].map((_, i) => {
    const a = (i / n) * Math.PI * 2;
    const b = a + Math.PI / n;
    return <path key={i} d={`M${cx} ${cy}L${cx + 400 * Math.cos(a)} ${cy + 400 * Math.sin(a)}L${cx + 400 * Math.cos(b)} ${cy + 400 * Math.sin(b)}Z`} fill={color} opacity={op} />;
  });

function PlayingCard({ x, y, r, rank, suit, red, w = 86 }: { x: number; y: number; r: number; rank: string; suit: string; red: boolean; w?: number }) {
  const h = w * 1.4;
  return (
    <g transform={`translate(${x} ${y}) rotate(${r})`}>
      <rect x={-w / 2 + 3} y={-h / 2 + 5} width={w} height={h} rx="8" fill="#000" opacity="0.3" />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="8" fill="#fffdf6" stroke="#d6d0bf" />
      <text x={-w / 2 + 8} y={-h / 2 + 24} fontSize="22" fontWeight="800" fill={red ? '#d42a2a' : '#141414'} fontFamily="Georgia, serif">{rank}</text>
      <text x="0" y="14" fontSize="46" textAnchor="middle" fill={red ? '#d42a2a' : '#141414'}>{suit}</text>
    </g>
  );
}

function Chip({ x, y, color, r = 22 }: { x: number; y: number; color: string; r?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="5" rx={r} ry={r * 0.45} fill="#000" opacity="0.3" />
      <circle r={r} fill={color} />
      <circle r={r} fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="6 6.6" />
      <circle r={r * 0.62} fill="none" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.5" />
    </g>
  );
}

export function GameArt({ id }: { id: ArtId }) {
  switch (id) {
    case 'slots':
      return (
        <Frame id={id} from="#5b1a8c" to="#e0336f" glow="#ffd166">
          {rays(150, 150, 14, '#ffd166', 0.1)}
          <rect x="34" y="88" width="232" height="132" rx="16" fill="#2a0b3f" stroke="#ffd166" strokeWidth="6" />
          {[0, 1, 2].map((i) => <rect key={i} x={48 + i * 70} y="100" width="64" height="108" rx="8" fill="#fff8ea" />)}
          <text x="80" y="176" fontSize="64" fontWeight="900" textAnchor="middle" fill="#e02f2f" fontFamily="Georgia, serif">7</text>
          <text x="150" y="176" fontSize="64" fontWeight="900" textAnchor="middle" fill="#e02f2f" fontFamily="Georgia, serif">7</text>
          <text x="220" y="176" fontSize="64" fontWeight="900" textAnchor="middle" fill="#e02f2f" fontFamily="Georgia, serif">7</text>
          <rect x="34" y="150" width="232" height="4" fill="#ffd166" opacity="0.8" />
          <circle cx="282" cy="110" r="10" fill="#ffd166" /><rect x="279" y="118" width="6" height="56" rx="3" fill="#ffd166" />
          {[40, 90, 210, 260].map((x, i) => <circle key={x} cx={x} cy={248 + (i % 2) * 14} r="12" fill="#ffd166" stroke="#c8902a" strokeWidth="3" />)}
        </Frame>
      );
    case 'blackjack':
      return (
        <Frame id={id} from="#0f5a3a" to="#06261a" glow="#9ef0c0">
          <ellipse cx="150" cy="330" rx="210" ry="90" fill="none" stroke="#f0d27a" strokeOpacity="0.35" strokeWidth="3" />
          <PlayingCard x={112} y={150} r={-12} rank="A" suit="♠" red={false} />
          <PlayingCard x={186} y={156} r={10} rank="K" suit="♥" red />
          <Chip x={70} y={262} color="#d43c3c" /><Chip x={70} y={250} color="#2b6fd4" /><Chip x={232} y={268} color="#111" />
          <text x="150" y="58" textAnchor="middle" fontSize="34" fontWeight="900" fill="#f0d27a" fontFamily="Georgia, serif">21</text>
        </Frame>
      );
    case 'roulette':
      return (
        <Frame id={id} from="#7a0f1d" to="#22040a" glow="#ffb3b3">
          <g transform="translate(150 160)">
            <circle r="104" fill="#3b1d0c" stroke="#d9a441" strokeWidth="6" />
            {[...Array(24)].map((_, i) => (
              <path key={i} d={`M0 0L${92 * Math.cos((i * 15 * Math.PI) / 180)} ${92 * Math.sin((i * 15 * Math.PI) / 180)}A92 92 0 0 1 ${92 * Math.cos(((i + 1) * 15 * Math.PI) / 180)} ${92 * Math.sin(((i + 1) * 15 * Math.PI) / 180)}Z`} fill={i === 0 ? '#159a4a' : i % 2 ? '#c81e2a' : '#151515'} />
            ))}
            <circle r="56" fill="#5a3415" stroke="#d9a441" strokeWidth="3" />
            {[0, 45, 90, 135].map((a) => <rect key={a} x="-3" y="-50" width="6" height="100" rx="3" fill="#d9a441" transform={`rotate(${a})`} />)}
            <circle r="12" fill="#f2cf72" />
            <circle cx="62" cy="-60" r="9" fill="#fff" />
          </g>
        </Frame>
      );
    case 'scratch':
      return (
        <Frame id={id} from="#f2c14e" to="#b9761b" glow="#fff3c4">
          <g transform="translate(150 160) rotate(-6)">
            <rect x="-104" y="-110" width="208" height="220" rx="14" fill="#fff4d6" stroke="#8a5a12" strokeWidth="4" />
            {[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
              <rect key={`${r}${c}`} x={-88 + c * 60} y={-92 + r * 62} width="52" height="52" rx="8" fill={r === 1 && c > 0 ? '#ffe28a' : '#b7b7b7'} />
            )))}
            <text x="-2" y="-28" fontSize="18" fontWeight="900" fill="#8a5a12" textAnchor="middle" transform="translate(60 0)">$50</text>
            <text x="60" y="34" fontSize="18" fontWeight="900" fill="#8a5a12" textAnchor="middle">$50</text>
          </g>
          <circle cx="232" cy="250" r="30" fill="#ffd24d" stroke="#a86b10" strokeWidth="4" />
          <text x="232" y="260" fontSize="28" fontWeight="900" fill="#a86b10" textAnchor="middle">$</text>
        </Frame>
      );
    case 'keno':
      return (
        <Frame id={id} from="#1a4fd6" to="#0a1a52" glow="#9cc4ff">
          {[...Array(5)].map((_, r) => [...Array(5)].map((__, c) => {
            const n = r * 5 + c + 1;
            const hot = [3, 7, 12, 14, 19, 23].includes(n);
            return (
              <g key={n} transform={`translate(${54 + c * 48} ${70 + r * 48})`}>
                <circle r="20" fill={hot ? '#ffcf3f' : '#ffffff'} opacity={hot ? 1 : 0.16} />
                <text y="6" fontSize="16" fontWeight="800" textAnchor="middle" fill={hot ? '#5a3a00' : '#ffffff'} opacity={hot ? 1 : 0.6}>{n}</text>
              </g>
            );
          }))}
        </Frame>
      );
    case 'wheel':
      return (
        <Frame id={id} from="#0a6c74" to="#042a30" glow="#a7fff4">
          <g transform="translate(150 160)">
            {[...Array(12)].map((_, i) => <rect key={i} x="-6" y="-128" width="12" height="40" rx="6" fill="#d9a441" transform={`rotate(${i * 30})`} />)}
            {[...Array(12)].map((_, i) => (
              <path key={`s${i}`} d={`M0 0L${98 * Math.cos((i * 30 * Math.PI) / 180)} ${98 * Math.sin((i * 30 * Math.PI) / 180)}A98 98 0 0 1 ${98 * Math.cos(((i + 1) * 30 * Math.PI) / 180)} ${98 * Math.sin(((i + 1) * 30 * Math.PI) / 180)}Z`}
                fill={['#ffcf3f', '#21c6b5', '#ff6b6b', '#2b3b4a'][i % 4]} />
            ))}
            <circle r="98" fill="none" stroke="#d9a441" strokeWidth="8" />
            <circle r="26" fill="#3b1d0c" stroke="#d9a441" strokeWidth="5" />
            <path d="M-14 -118 L14 -118 L0 -92 Z" fill="#fff" transform="translate(0 -14)" />
          </g>
        </Frame>
      );
    case 'baccarat':
      return (
        <Frame id={id} from="#4a0e2e" to="#12030c" glow="#ffc2e2">
          <text x="150" y="68" textAnchor="middle" fontSize="20" fontWeight="800" letterSpacing="6" fill="#f0d27a" fontFamily="Georgia, serif">PUNTO · BANCO</text>
          <PlayingCard x={104} y={170} r={-8} rank="9" suit="♦" red />
          <PlayingCard x={196} y={170} r={8} rank="8" suit="♣" red={false} />
          <Chip x={110} y={282} color="#7b2cbf" /><Chip x={150} y={290} color="#e0a526" /><Chip x={190} y={282} color="#1b998b" />
        </Frame>
      );
    case 'kite':
      return (
        <Frame id={id} from="#1c3faa" to="#ff7a59" glow="#ffe3a3">
          <path d="M10 330 C 90 320, 160 260, 230 110" fill="none" stroke="#ffffff" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
          <path d="M10 330 C 90 320, 160 260, 230 110 L 300 400 L 0 400 Z" fill="#ffffff" opacity="0.08" />
          <g transform="translate(232 96) rotate(-18)">
            <polygon points="0,-48 34,0 0,58 -34,0" fill="#fb7185" stroke="#fff" strokeWidth="4" />
            <line x1="0" y1="-48" x2="0" y2="58" stroke="#fff" strokeWidth="3" /><line x1="-34" y1="0" x2="34" y2="0" stroke="#fff" strokeWidth="3" />
            <path d="M0 58 q-16 24 0 44 q16 20 0 40" fill="none" stroke="#ffe08a" strokeWidth="4" />
          </g>
          <text x="40" y="96" fontSize="40" fontWeight="900" fill="#fff" opacity="0.95">2.47×</text>
        </Frame>
      );
    case 'dice':
      return (
        <Frame id={id} from="#3a1c8c" to="#0d0630" glow="#c9b6ff">
          {[[96, 150, -14], [196, 186, 12]].map(([x, y, r], k) => (
            <g key={k} transform={`translate(${x} ${y}) rotate(${r})`}>
              <rect x="-56" y="-56" width="112" height="112" rx="22" fill="#000" opacity="0.3" transform="translate(5 8)" />
              <rect x="-56" y="-56" width="112" height="112" rx="22" fill={k ? '#ff4d6d' : '#ffffff'} />
              {(k ? [[-28, -28], [28, -28], [0, 0], [-28, 28], [28, 28]] : [[-28, -28], [0, 0], [28, 28]]).map(([a, b], i) => <circle key={i} cx={a} cy={b} r="10" fill={k ? '#fff' : '#3a1c8c'} />)}
            </g>
          ))}
        </Frame>
      );
    case 'pegfall':
      return (
        <Frame id={id} from="#6d1bb3" to="#1d0638" glow="#ff9cf0">
          {[...Array(8)].map((_, r) => [...Array(r + 3)].map((__, j) => <circle key={`${r}-${j}`} cx={150 + (j - (r + 2) / 2) * 30} cy={58 + r * 28} r="4.5" fill="#fff" opacity="0.85" />))}
          {['#ff3b3b', '#ff8a3b', '#ffc93b', '#ffe66b', '#ffc93b', '#ff8a3b', '#ff3b3b'].map((c, i) => <rect key={i} x={45 + i * 30.5} y="292" width="26" height="22" rx="5" fill={c} />)}
          <circle cx="166" cy="150" r="11" fill="#ff5fae" stroke="#fff" strokeWidth="3" />
        </Frame>
      );
    case 'mines':
      return (
        <Frame id={id} from="#0f5132" to="#03170e" glow="#7dffb8">
          {[...Array(4)].map((_, r) => [...Array(4)].map((__, c) => {
            const x = 42 + c * 56;
            const y = 52 + r * 56;
            const k = r * 4 + c;
            const gem = [1, 6, 9, 14].includes(k);
            const bomb = k === 11;
            return (
              <g key={k}>
                <rect x={x} y={y} width="48" height="48" rx="9" fill={gem || bomb ? '#082d1c' : '#1f7a4c'} stroke="#2fd08a" strokeOpacity={gem ? 0.9 : 0.2} />
                {gem && <polygon points={`${x + 24},${y + 9} ${x + 40},${y + 21} ${x + 24},${y + 41} ${x + 8},${y + 21}`} fill="#3cf0a0" stroke="#d8fff0" strokeWidth="2" />}
                {bomb && <><circle cx={x + 24} cy={y + 27} r="13" fill="#141414" /><rect x={x + 27} y={y + 7} width="4" height="10" fill="#ff9a3b" /><circle cx={x + 29} cy={y + 7} r="4" fill="#ffd23b" /></>}
              </g>
            );
          }))}
        </Frame>
      );
    case 'limbo':
      return (
        <Frame id={id} from="#141e4f" to="#04060f" glow="#ffb15c">
          {[...Array(40)].map((_, i) => <circle key={i} cx={(i * 73) % 300} cy={(i * 131) % 300} r={i % 5 ? 1.2 : 2.2} fill="#fff" opacity="0.6" />)}
          <g transform="translate(150 170) rotate(-30)">
            <path d="M0 -84 C 28 -56, 30 -10, 22 36 L -22 36 C -30 -10, -28 -56, 0 -84 Z" fill="#f5f7ff" />
            <circle cy="-26" r="12" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="4" />
            <path d="M-22 10 L-44 46 L-20 36 Z M22 10 L44 46 L20 36 Z" fill="#ef4444" />
            <path d="M-14 38 Q0 90 14 38 Z" fill="#ffb15c" />
          </g>
          <text x="150" y="330" textAnchor="middle" fontSize="40" fontWeight="900" fill="#ffb15c" opacity="0.95">100×</text>
        </Frame>
      );
    case 'hilo':
      return (
        <Frame id={id} from="#ff7a1a" to="#7a1405" glow="#ffe0a3">
          <PlayingCard x={150} y={172} r={0} rank="7" suit="♥" red w={104} />
          <g transform="translate(150 54)"><path d="M0 -20 L26 10 L10 10 L10 24 L-10 24 L-10 10 L-26 10 Z" fill="#fff" /></g>
          <g transform="translate(150 300) rotate(180)"><path d="M0 -20 L26 10 L10 10 L10 24 L-10 24 L-10 10 L-26 10 Z" fill="#fff" /></g>
        </Frame>
      );
  }
}
