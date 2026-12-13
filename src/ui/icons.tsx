// Windoes 12 icon set: original glossy icons drawn on a 64×64 grid. Light comes from the top left; every
// object has a body gradient, a darker edge and a soft highlight, and the whole icon casts a small shadow.
import { useId, type CSSProperties, type ReactElement } from 'react';

type G = (n: string) => string;
type Draw = (g: G) => ReactElement;

/** Vertical linear gradient from a to b (or through several stops). */
function lin(id: string, stops: string[], x2 = 0, y2 = 1, x1 = 0, y1 = 0) {
  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops.map((c, i) => <stop key={i} offset={stops.length === 1 ? 0 : i / (stops.length - 1)} stopColor={c} />)}
    </linearGradient>
  );
}
function rad(id: string, stops: string[], cx = 0.35, cy = 0.3, r = 0.75) {
  return (
    <radialGradient id={id} cx={cx} cy={cy} r={r}>
      {stops.map((c, i) => <stop key={i} offset={i / (stops.length - 1)} stopColor={c} />)}
    </radialGradient>
  );
}
const url = (id: string) => `url(#${id})`;
/** The white sheen across the upper half of an object. */
const shine = (id: string, o = 0.55) => lin(id, [`rgba(255,255,255,${o})`, 'rgba(255,255,255,0)']);

// ------------------------------------------------------------------ shared shapes
function page(g: G, accent: string, accent2: string, body: ReactElement | null, x = 13) {
  return (
    <>
      <defs>
        {lin(g('p'), ['#ffffff', '#e8edf3'])}
        {lin(g('f'), ['#d5dce6', '#f7f9fc'], 1, 1)}
        {lin(g('a'), [accent, accent2])}
      </defs>
      <path d={`M${x} 6h26l12 12v38a3 3 0 0 1-3 3H${x}a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z`} fill={url(g('p'))} stroke="rgba(40,55,80,0.28)" strokeWidth="1" />
      <path d={`M${x + 26} 6v9a3 3 0 0 0 3 3h9z`} fill={url(g('f'))} stroke="rgba(40,55,80,0.22)" strokeWidth="1" strokeLinejoin="round" />
      {body}
    </>
  );
}
const lines = (x: number, y: number, n: number, w: number[], gap = 5, color = '#b8c2d0') =>
  Array.from({ length: n }, (_, i) => <rect key={i} x={x} y={y + i * gap} width={w[i % w.length]} height="2.2" rx="1.1" fill={color} />);

function folderShape(g: G, emblem: ReactElement | null) {
  return (
    <>
      <defs>
        {lin(g('back'), ['#f0a933', '#d98516'])}
        {lin(g('front'), ['#ffd863', '#f6ae2d'])}
        {shine(g('s'), 0.6)}
        {lin(g('paper'), ['#ffffff', '#e4ecf2'])}
      </defs>
      <path d="M5 14a4 4 0 0 1 4-4h14l5 5h27a4 4 0 0 1 4 4v31a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill={url(g('back'))} />
      <rect x="9" y="17" width="44" height="22" rx="2" fill={url(g('paper'))} stroke="rgba(0,0,0,0.08)" />
      <rect x="12" y="20" width="40" height="18" rx="2" fill="#9fd8b2" opacity="0.9" />
      <path d="M3.5 26.5a4 4 0 0 1 4-4h49a4 4 0 0 1 4 4l-2.2 24a4 4 0 0 1-4 3.5H9.7a4 4 0 0 1-4-3.5z" fill={url(g('front'))} stroke="rgba(150,90,0,0.35)" strokeWidth="1" />
      <path d="M5.5 27a3 3 0 0 1 3-3h47a3 3 0 0 1 3 3l-.4 4.5H5.9z" fill={url(g('s'))} />
      {emblem}
    </>
  );
}

// ------------------------------------------------------------------ icons
const ICONS: Record<string, Draw> = {
  folder: (g) => folderShape(g, null),
  home: (g) =>
    folderShape(
      g,
      <path d="M32 31l-10 8.5h3V47h5.5v-5h3v5H39v-7.5h3z" fill="rgba(160,95,0,0.55)" />,
    ),

  browser: (g) => (
    <>
      <defs>
        {rad(g('sea'), ['#8ee3ff', '#2b9cf0', '#0f4fb8'], 0.35, 0.3, 0.8)}
        {lin(g('land'), ['#7be08a', '#2f9e52'])}
        {lin(g('ring'), ['#ffb648', '#f2701d'], 1, 0)}
        {shine(g('s'), 0.7)}
      </defs>
      <circle cx="32" cy="32" r="24" fill={url(g('sea'))} stroke="rgba(0,40,110,0.45)" strokeWidth="1" />
      <path d="M17 22c4-4 9-5 12-3s1 6 4 7 6-1 7 2-3 5-6 6-4 5-8 5-6-4-8-8-4-6-1-9z" fill={url(g('land'))} opacity="0.95" />
      <path d="M40 40c3-1 6 1 7 3s-2 6-5 7-6-1-6-4 1-5 4-6z" fill={url(g('land'))} opacity="0.95" />
      <path d="M30 9c-6 6-6 40 0 46M34 9c6 6 6 40 0 46M9 32h46" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" fill="none" />
      <ellipse cx="27" cy="20" rx="15" ry="9" fill={url(g('s'))} />
      <path d="M4 40c6 10 30 14 52 2 6-4 6-7 2-8" fill="none" stroke={url(g('ring'))} strokeWidth="4" strokeLinecap="round" />
      <circle cx="58" cy="34" r="3" fill="#fff3d6" stroke="#f2701d" strokeWidth="1.5" />
    </>
  ),

  mail: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#ffffff', '#dbe3ee'])}
        {lin(g('flap'), ['#f3f6fa', '#c9d3e1'])}
        {rad(g('seal'), ['#ff8a75', '#e2412f', '#a81e14'], 0.35, 0.3, 0.8)}
        {lin(g('edge'), ['#4a8df0', '#2258c9'])}
      </defs>
      <rect x="5" y="14" width="54" height="38" rx="4" fill={url(g('b'))} stroke="rgba(30,60,110,0.35)" />
      <path d="M5 49l20-16M59 49L39 33" stroke="rgba(30,60,110,0.22)" strokeWidth="1.2" />
      <path d="M6 16.5a3 3 0 0 1 2-1.5h48a3 3 0 0 1 2 1.5L34 36a3.5 3.5 0 0 1-4 0z" fill={url(g('flap'))} stroke="rgba(30,60,110,0.3)" />
      <rect x="5" y="14" width="54" height="3.5" rx="1.5" fill={url(g('edge'))} opacity="0.9" />
      <circle cx="32" cy="34" r="7.5" fill={url(g('seal'))} stroke="rgba(120,20,10,0.5)" />
      <path d="M28.5 34l2.5 2.5 4.5-5" stroke="#ffe2d8" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),

  messages: (g) => (
    <>
      <defs>
        {lin(g('a'), ['#8ef09b', '#29a94a'])}
        {lin(g('b'), ['#6fb6ff', '#2563dc'])}
        {shine(g('s'), 0.55)}
      </defs>
      <path d="M8 12h30a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5H20l-8 7v-7H8a5 5 0 0 1-5-5V17a5 5 0 0 1 5-5z" fill={url(g('a'))} stroke="rgba(10,90,30,0.45)" />
      <path d="M26 24h30a5 5 0 0 1 5 5v15a5 5 0 0 1-5 5h-4v7l-8-7H26a5 5 0 0 1-5-5V29a5 5 0 0 1 5-5z" fill={url(g('b'))} stroke="rgba(10,40,120,0.5)" />
      <path d="M26 25h30a4 4 0 0 1 4 4v5H22v-5a4 4 0 0 1 4-4z" fill={url(g('s'))} />
      <circle cx="33" cy="37" r="2.6" fill="#fff" /><circle cx="41" cy="37" r="2.6" fill="#fff" /><circle cx="49" cy="37" r="2.6" fill="#fff" />
    </>
  ),

  terminal: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#4a5263', '#171b23'])}
        {lin(g('bar'), ['#7d8698', '#535b6b'])}
        {shine(g('s'), 0.18)}
      </defs>
      <rect x="5" y="9" width="54" height="46" rx="5" fill={url(g('b'))} stroke="rgba(0,0,0,0.6)" />
      <path d="M5 14a5 5 0 0 1 5-5h44a5 5 0 0 1 5 5v3H5z" fill={url(g('bar'))} />
      <circle cx="11" cy="13" r="1.6" fill="#ff6159" /><circle cx="16" cy="13" r="1.6" fill="#ffbd2e" /><circle cx="21" cy="13" r="1.6" fill="#28c941" />
      <path d="M13 27l8 6-8 6" stroke="#4fe38a" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="25" y="38" width="13" height="3.4" rx="1.4" fill="#4fe38a" />
      <rect x="5" y="17" width="54" height="16" fill={url(g('s'))} />
    </>
  ),

  work: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#d9975a', '#9a5a2a'])}
        {lin(g('h'), ['#8a5226', '#5c3415'])}
        {lin(g('gold'), ['#ffe9a3', '#d6a12b'])}
        {shine(g('s'), 0.4)}
      </defs>
      <path d="M23 18v-4a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v4h-4v-3.5H27V18z" fill={url(g('h'))} />
      <rect x="5" y="18" width="54" height="36" rx="5" fill={url(g('b'))} stroke="rgba(70,35,10,0.6)" />
      <path d="M5 30c9 4 45 4 54 0" stroke="rgba(70,35,10,0.45)" strokeWidth="1.5" fill="none" />
      <rect x="5" y="18" width="54" height="12" rx="5" fill={url(g('s'))} />
      <rect x="27" y="28" width="10" height="8" rx="1.5" fill={url(g('gold'))} stroke="rgba(120,80,0,0.6)" />
      <rect x="30.5" y="31" width="3" height="3" rx="0.8" fill="#8a5a10" />
    </>
  ),

  goals: (g) => (
    <>
      <defs>
        {lin(g('cup'), ['#fff0a8', '#f5c234', '#c98a0c'])}
        {lin(g('base'), ['#8a5a36', '#4d2f19'])}
        {shine(g('s'), 0.7)}
      </defs>
      <path d="M17 13H9a2 2 0 0 0-2 2c0 9 5 14 12 15M47 13h8a2 2 0 0 1 2 2c0 9-5 14-12 15" fill="none" stroke={url(g('cup'))} strokeWidth="4" />
      <path d="M16 8h32v12c0 10-7 17-16 17S16 30 16 20z" fill={url(g('cup'))} stroke="rgba(130,80,0,0.55)" />
      <path d="M19 10h12c-1 10-1 17 0 24-7-2-12-8-12-14z" fill={url(g('s'))} />
      <rect x="28" y="36" width="8" height="8" fill="#e3a51e" />
      <path d="M20 44h24l3 6H17z" fill="#f0bd36" stroke="rgba(130,80,0,0.5)" />
      <rect x="15" y="50" width="34" height="7" rx="1.5" fill={url(g('base'))} />
      <path d="M32 14l2.1 4.4 4.8.6-3.5 3.3.9 4.7-4.3-2.3-4.3 2.3.9-4.7-3.5-3.3 4.8-.6z" fill="#fff8d6" opacity="0.95" />
    </>
  ),

  resume: (g) =>
    page(
      g,
      '#5aa2ff',
      '#2a63d4',
      <>
        <rect x="14" y="10" width="22" height="13" rx="2" fill={url(g('a'))} />
        <circle cx="20" cy="15" r="2.6" fill="#fff" />
        <path d="M16 21a4 4 0 0 1 8 0z" fill="#fff" />
        <rect x="26" y="13" width="8" height="2" rx="1" fill="#e6f0ff" /><rect x="26" y="17" width="6" height="2" rx="1" fill="#cfe0ff" />
        {lines(15, 29, 5, [32, 26, 30, 22, 28])}
        <circle cx="45" cy="50" r="7" fill="#2fbf71" stroke="#1d8a4f" />
        <path d="M41.8 50l2.2 2.2 4-4.2" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>,
    ),

  calendar: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#ffffff', '#e4e9f0'])}
        {lin(g('top'), ['#ff7b6e', '#d8362d'])}
        {lin(g('ring'), ['#f2f4f8', '#9aa4b4'])}
      </defs>
      <rect x="7" y="10" width="50" height="46" rx="5" fill={url(g('b'))} stroke="rgba(40,50,70,0.3)" />
      <path d="M7 15a5 5 0 0 1 5-5h40a5 5 0 0 1 5 5v8H7z" fill={url(g('top'))} />
      <rect x="17" y="5" width="4" height="10" rx="2" fill={url(g('ring'))} stroke="rgba(0,0,0,0.25)" />
      <rect x="43" y="5" width="4" height="10" rx="2" fill={url(g('ring'))} stroke="rgba(0,0,0,0.25)" />
      <text x="32" y="48" textAnchor="middle" fontFamily="Verdana, 'DejaVu Sans', sans-serif" fontWeight="700" fontSize="21" fill="#2b3444">12</text>
      <rect x="7" y="23" width="50" height="1.2" fill="rgba(0,0,0,0.08)" />
    </>
  ),

  settings: (g) => (
    <>
      <defs>
        {lin(g('panel'), ['#5aa0ff', '#1f5fd6'])}
        {lin(g('metal'), ['#f4f6f9', '#aeb6c3'])}
        {lin(g('gear'), ['#e9edf2', '#8f99a8'])}
        {shine(g('s'), 0.45)}
      </defs>
      <rect x="22" y="6" width="36" height="44" rx="5" fill={url(g('panel'))} stroke="rgba(10,40,120,0.55)" />
      <rect x="22" y="6" width="36" height="18" rx="5" fill={url(g('s'))} />
      {[30, 40, 50].map((x, i) => (
        <g key={x}>
          <rect x={x - 1.2} y="12" width="2.4" height="32" rx="1.2" fill="rgba(0,20,70,0.45)" />
          <rect x={x - 4} y={[30, 18, 26][i]} width="8" height="6" rx="2" fill={url(g('metal'))} stroke="rgba(0,0,0,0.3)" />
        </g>
      ))}
      <g transform="translate(19 42)">
        <path
          d="M-2.4-14h4.8l.9 4.2 3.2 1.3 3.6-2.4 3.4 3.4-2.4 3.6 1.3 3.2 4.2.9v4.8l-4.2.9-1.3 3.2 2.4 3.6-3.4 3.4-3.6-2.4-3.2 1.3-.9 4.2h-4.8l-.9-4.2-3.2-1.3-3.6 2.4-3.4-3.4 2.4-3.6-1.3-3.2-4.2-.9v-4.8l4.2-.9 1.3-3.2-2.4-3.6 3.4-3.4 3.6 2.4 3.2-1.3z"
          fill={url(g('gear'))}
          stroke="rgba(40,50,65,0.55)"
        />
        <circle r="4.5" fill="#5d6778" stroke="rgba(0,0,0,0.35)" />
      </g>
    </>
  ),

  software: (g) => (
    <>
      <defs>
        {lin(g('top'), ['#ffe0a1', '#ffc35c'])}
        {lin(g('l'), ['#f6a83c', '#d9801c'])}
        {lin(g('r'), ['#e08a2a', '#b8630f'])}
        {rad(g('badge'), ['#7cc0ff', '#2a74e8', '#1748a8'], 0.35, 0.3, 0.8)}
      </defs>
      <path d="M32 8l24 11-24 11L8 19z" fill={url(g('top'))} stroke="rgba(140,70,0,0.45)" strokeLinejoin="round" />
      <path d="M8 19l24 11v26L8 45z" fill={url(g('l'))} stroke="rgba(140,70,0,0.45)" strokeLinejoin="round" />
      <path d="M56 19L32 30v26l24-11z" fill={url(g('r'))} stroke="rgba(140,70,0,0.45)" strokeLinejoin="round" />
      <path d="M20 13.5l24 11v8l-5 2.3v-8L15 15.8z" fill="#fff6e2" opacity="0.85" />
      <circle cx="46" cy="45" r="12" fill={url(g('badge'))} stroke="rgba(10,40,120,0.6)" />
      <path d="M46 38v12M40.5 45l5.5 5.5 5.5-5.5" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),

  notes: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#fff7b0', '#ffd84a'])}
        {lin(g('f'), ['#e9b92a', '#fbe17a'], 1, 1)}
        {rad(g('pin'), ['#ff9b8f', '#e23b2c', '#9e1b12'], 0.35, 0.3, 0.8)}
      </defs>
      <path d="M8 10h48v34L42 58H8z" fill={url(g('b'))} stroke="rgba(150,110,0,0.45)" />
      <path d="M42 58V48a4 4 0 0 1 4-4h10z" fill={url(g('f'))} stroke="rgba(150,110,0,0.4)" strokeLinejoin="round" />
      {lines(14, 24, 5, [34, 30, 34, 22, 18], 6, 'rgba(150,110,0,0.35)')}
      <circle cx="32" cy="12" r="5" fill={url(g('pin'))} stroke="rgba(100,10,0,0.5)" />
    </>
  ),

  calculator: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#5b6577', '#20262f'])}
        {lin(g('lcd'), ['#d6ffe0', '#98dcae'])}
        {lin(g('k'), ['#f5f7fa', '#c6ccd6'])}
        {lin(g('o'), ['#ffbe5c', '#f07d16'])}
      </defs>
      <rect x="12" y="5" width="40" height="54" rx="6" fill={url(g('b'))} stroke="rgba(0,0,0,0.6)" />
      <rect x="16" y="10" width="32" height="12" rx="2" fill={url(g('lcd'))} stroke="rgba(0,0,0,0.35)" />
      <text x="45" y="19.5" textAnchor="end" fontFamily="'DejaVu Sans Mono', monospace" fontSize="8.5" fontWeight="700" fill="#24432e">1,024</text>
      {[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={16 + c * 8.5} y={26 + r * 7.8} width="7" height="6" rx="1.3" fill={url(g('k'))} />))}
      <rect x="41.5" y="26" width="6.5" height="14" rx="1.3" fill={url(g('o'))} />
      <rect x="41.5" y="41.6" width="6.5" height="13.8" rx="1.3" fill={url(g('o'))} />
    </>
  ),

  textview: (g) => page(g, '#8fa0b8', '#62748f', <>{lines(16, 22, 7, [30, 32, 26, 32, 30, 20, 26], 5)}</>),

  photos: (g) => (
    <>
      <defs>
        {lin(g('sky'), ['#7fd0ff', '#3d8de8'])}
        {lin(g('hill'), ['#7fe27a', '#2c9a47'])}
        {lin(g('hill2'), ['#4cc06a', '#1f7a3a'])}
        {rad(g('sun'), ['#fff7c2', '#ffd03a', '#f59e0b'], 0.4, 0.4, 0.7)}
        {lin(g('frame'), ['#ffffff', '#dfe5ee'])}
      </defs>
      <rect x="5" y="10" width="54" height="44" rx="4" fill={url(g('frame'))} stroke="rgba(30,45,70,0.35)" />
      <rect x="9" y="14" width="46" height="36" rx="2" fill={url(g('sky'))} />
      <circle cx="43" cy="24" r="5.5" fill={url(g('sun'))} />
      <path d="M9 42c7-8 13-11 19-6s9 2 14-3 9-1 13 3v14H9z" fill={url(g('hill2'))} />
      <path d="M9 46c8-5 15-6 22-2s14 0 24-3v9H9z" fill={url(g('hill'))} />
      <path d="M9 14h46v10C38 20 24 21 9 27z" fill="rgba(255,255,255,0.25)" />
    </>
  ),

  music: (g) => (
    <>
      <defs>
        {rad(g('d'), ['#ff9ccc', '#e83e8c', '#9c1557'], 0.35, 0.3, 0.85)}
        {shine(g('s'), 0.55)}
      </defs>
      <circle cx="32" cy="32" r="26" fill={url(g('d'))} stroke="rgba(110,10,60,0.55)" />
      <ellipse cx="28" cy="20" rx="17" ry="10" fill={url(g('s'))} />
      <path d="M26 18l18-5v24.5a5.5 5.5 0 1 1-3-4.9V20.5l-12 3.3v17.7a5.5 5.5 0 1 1-3-4.9z" fill="#fff" stroke="rgba(110,10,60,0.35)" strokeWidth="0.8" />
    </>
  ),

  interview: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#6ab0ff', '#2a62d8'])}
        {lin(g('lens'), ['#4b5567', '#11151c'])}
        {shine(g('s'), 0.5)}
      </defs>
      <rect x="5" y="17" width="38" height="30" rx="6" fill={url(g('b'))} stroke="rgba(10,40,120,0.55)" />
      <rect x="5" y="17" width="38" height="12" rx="6" fill={url(g('s'))} />
      <path d="M43 27l15-8v26l-15-8z" fill={url(g('b'))} stroke="rgba(10,40,120,0.55)" strokeLinejoin="round" />
      <circle cx="20" cy="32" r="8" fill={url(g('lens'))} stroke="#d6e4ff" strokeWidth="2" />
      <circle cx="17.5" cy="29.5" r="2.4" fill="rgba(255,255,255,0.6)" />
      <circle cx="36" cy="23" r="2.6" fill="#ff4d4d" stroke="#fff" strokeWidth="1" />
    </>
  ),

  spreadsheet: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#4fd987', '#1c9450'])}
        {lin(g('sheet'), ['#ffffff', '#e8f5ec'])}
        {shine(g('s'), 0.45)}
      </defs>
      <rect x="6" y="7" width="52" height="50" rx="5" fill={url(g('b'))} stroke="rgba(0,80,30,0.55)" />
      <rect x="11" y="15" width="42" height="37" rx="2" fill={url(g('sheet'))} />
      {[0, 1, 2, 3, 4].map((r) => <rect key={r} x="11" y={22 + r * 7} width="42" height="1" fill="#b9dcc5" />)}
      {[0, 1, 2].map((c) => <rect key={c} x={22 + c * 10.5} y="15" width="1" height="37" fill="#b9dcc5" />)}
      <rect x="11" y="15" width="42" height="7" fill="#c9edd6" />
      <rect x="25" y="38" width="4" height="12" fill="#2a9d5c" /><rect x="31" y="32" width="4" height="18" fill="#2a9d5c" /><rect x="37" y="42" width="4" height="8" fill="#2a9d5c" /><rect x="43" y="28" width="4" height="22" fill="#2a9d5c" />
      <rect x="6" y="7" width="52" height="8" rx="5" fill={url(g('s'))} />
    </>
  ),

  company: (g) => (
    <>
      <defs>
        {lin(g('t'), ['#9fd4ff', '#3b82e0', '#2457b8'], 1, 1)}
        {lin(g('t2'), ['#6aa8f0', '#1f4fa8'])}
        {lin(g('w'), ['#e8f6ff', '#9fd0ff'])}
      </defs>
      <path d="M14 58V14l20-6v50z" fill={url(g('t'))} stroke="rgba(10,40,110,0.55)" strokeLinejoin="round" />
      <path d="M34 58V22l16 5v31z" fill={url(g('t2'))} stroke="rgba(10,40,110,0.55)" strokeLinejoin="round" />
      {[0, 1, 2, 3, 4, 5].map((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={17.5 + c * 5.4} y={17 + r * 6.6} width="3.6" height="4.4" rx="0.6" fill={url(g('w'))} opacity={0.75 + ((r + c) % 3) * 0.08} />))}
      {[0, 1, 2, 3].map((r) => <rect key={r} x="38" y={31 + r * 6.4} width="8.5" height="3.6" rx="0.6" fill="#cfe6ff" opacity="0.8" />)}
      <rect x="8" y="56" width="48" height="3" rx="1.5" fill="#56657a" />
      <path d="M24 9V2" stroke="#56657a" strokeWidth="1.5" /><path d="M24 2.5h7l-2 2 2 2h-7z" fill="#ff5a4e" />
    </>
  ),

  sitesmith: (g) => (
    <>
      <defs>
        {lin(g('w'), ['#ffffff', '#e3eaf3'])}
        {lin(g('bar'), ['#ff8a5c', '#e2552a'])}
        {lin(g('pen'), ['#ffd36b', '#f29a17'], 1, 0)}
      </defs>
      <rect x="5" y="9" width="48" height="42" rx="4" fill={url(g('w'))} stroke="rgba(40,55,80,0.35)" />
      <path d="M5 13a4 4 0 0 1 4-4h40a4 4 0 0 1 4 4v4H5z" fill={url(g('bar'))} />
      <rect x="10" y="22" width="20" height="13" rx="1.5" fill="#bfe1ff" />
      <path d="M10 35l6-6 4 3 4-5 6 8z" fill="#3f9be8" />
      {lines(34, 23, 3, [14, 12, 14], 5)}
      {lines(10, 40, 2, [36, 28], 5)}
      <g transform="rotate(45 46 40)">
        <rect x="42" y="16" width="8" height="34" rx="1.5" fill={url(g('pen'))} stroke="rgba(120,60,0,0.6)" />
        <path d="M42 50h8l-4 8z" fill="#f5deb3" stroke="rgba(120,60,0,0.6)" strokeLinejoin="round" />
        <path d="M44.6 55.2h2.8L46 58z" fill="#333" />
        <rect x="42" y="16" width="8" height="5" rx="1.5" fill="#ff7c9c" />
      </g>
    </>
  ),

  cleaner: (g) => (
    <>
      <defs>
        {lin(g('sh'), ['#6ff0da', '#11a08e', '#0b6e62'])}
        {shine(g('s'), 0.55)}
      </defs>
      <path d="M32 5l22 8v16c0 14-9 24-22 30C19 53 10 43 10 29V13z" fill={url(g('sh'))} stroke="rgba(0,80,70,0.6)" strokeLinejoin="round" />
      <path d="M32 8l19 7v8c-12-3-26-3-38 3V15z" fill={url(g('s'))} />
      <path d="M22 31l7 7 13-14" stroke="#fff" strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M53 44l1.4 3.6L58 49l-3.6 1.4L53 54l-1.4-3.6L48 49l3.6-1.4z" fill="#ffe680" stroke="#e0a800" strokeWidth="0.8" />
      <path d="M9 48l1 2.4 2.4 1-2.4 1L9 55l-1-2.4-2.4-1 2.4-1z" fill="#ffe680" stroke="#e0a800" strokeWidth="0.6" />
    </>
  ),

  forge: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#8f7cff', '#4b33d1'])}
        {shine(g('s'), 0.45)}
        {lin(g('spark'), ['#ffe27a', '#ff9416'])}
      </defs>
      <rect x="6" y="6" width="52" height="52" rx="12" fill={url(g('b'))} stroke="rgba(30,10,110,0.6)" />
      <path d="M6 18a12 12 0 0 1 12-12h28a12 12 0 0 1 12 12v6C40 19 24 19 6 26z" fill={url(g('s'))} />
      <path d="M24 22l-10 10 10 10M40 22l10 10-10 10" stroke="#fff" strokeWidth="4.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M36 17l-8 30" stroke={url(g('spark'))} strokeWidth="4" strokeLinecap="round" />
    </>
  ),

  canvas: (g) => (
    <>
      <defs>
        {lin(g('wood'), ['#f7d7a3', '#d79b52'])}
        {lin(g('brush'), ['#5b3a1e', '#2d1a0b'])}
      </defs>
      <path d="M31 7C15 7 5 18 5 31s11 24 25 24c5 0 6-3 5-6s0-6 4-6h6c9 0 14-5 14-12C59 17 47 7 31 7z" fill={url(g('wood'))} stroke="rgba(110,60,10,0.55)" />
      <circle cx="40" cy="36" r="4" fill="#f5e6cf" stroke="rgba(110,60,10,0.35)" />
      <circle cx="17" cy="26" r="5" fill="#ef4444" /><circle cx="27" cy="16" r="5" fill="#f59e0b" /><circle cx="40" cy="16" r="5" fill="#22c55e" /><circle cx="50" cy="25" r="4.5" fill="#3b82f6" /><circle cx="18" cy="40" r="5" fill="#a855f7" />
      {[17, 27, 40, 50, 18].map((x, i) => <circle key={i} cx={x - 1.5} cy={[26, 16, 16, 25, 40][i] - 1.5} r="1.6" fill="rgba(255,255,255,0.6)" />)}
      <path d="M58 6L41 30" stroke={url(g('brush'))} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M42 28l-4 6c-1 2 1 4 3 2l3-6z" fill="#3b82f6" />
    </>
  ),

  ledgerpro: (g) => (
    <>
      <defs>
        {lin(g('c'), ['#3fc086', '#17704a'])}
        {lin(g('pg'), ['#ffffff', '#e6efe9'])}
        {rad(g('coin'), ['#fff1a8', '#f2bf2c', '#b8840a'], 0.35, 0.3, 0.8)}
      </defs>
      <rect x="11" y="7" width="40" height="50" rx="3" fill={url(g('pg'))} stroke="rgba(0,60,30,0.3)" transform="translate(3 0)" />
      <rect x="9" y="5" width="40" height="50" rx="4" fill={url(g('c'))} stroke="rgba(0,60,30,0.6)" />
      <rect x="9" y="5" width="6" height="50" rx="2" fill="rgba(0,0,0,0.18)" />
      <rect x="20" y="13" width="23" height="15" rx="2" fill="rgba(255,255,255,0.9)" />
      <path d="M22 25l5-5 4 3 9-8" stroke="#17704a" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <ellipse cx="46" cy="49" rx="11" ry="4" fill="#b8840a" />
      <ellipse cx="46" cy="45" rx="11" ry="4" fill="#d9a421" />
      <ellipse cx="46" cy="41" rx="11" ry="4" fill={url(g('coin'))} stroke="rgba(120,80,0,0.6)" />
      <text x="46" y="43.3" textAnchor="middle" fontFamily="Verdana, sans-serif" fontWeight="700" fontSize="6" fill="#8a5d00">$</text>
    </>
  ),

  monitor: (g) => (
    <>
      <defs>
        {lin(g('f'), ['#e8ecf2', '#9aa4b3'])}
        {lin(g('scr'), ['#1f2a3b', '#0b1018'])}
      </defs>
      <rect x="5" y="8" width="54" height="38" rx="4" fill={url(g('f'))} stroke="rgba(30,40,60,0.5)" />
      <rect x="9" y="12" width="46" height="30" rx="2" fill={url(g('scr'))} />
      <path d="M11 30h9l3-9 5 16 4-12 3 5h17" stroke="#3ee8a1" strokeWidth="2.4" fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M11 36h44" stroke="rgba(62,232,161,0.2)" strokeWidth="1" />
      <path d="M26 46h12l2 7H24z" fill="#9aa4b3" />
      <rect x="18" y="53" width="28" height="4" rx="2" fill={url(g('f'))} stroke="rgba(30,40,60,0.4)" />
    </>
  ),

  help: (g) => (
    <>
      <defs>
        {rad(g('r'), ['#ff8a80', '#e53935', '#a8231f'], 0.35, 0.3, 0.9)}
        {shine(g('s'), 0.6)}
      </defs>
      <circle cx="32" cy="32" r="26" fill={url(g('r'))} stroke="rgba(110,10,10,0.55)" />
      {[0, 90, 180, 270].map((a) => (
        <path key={a} d="M32 6a26 26 0 0 1 12 3l-5.5 11A14 14 0 0 0 32 18z" fill="#f7f8fa" transform={`rotate(${a + 22} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="13" fill="#2b72d8" stroke="rgba(10,40,110,0.5)" />
      <ellipse cx="27" cy="18" rx="16" ry="8" fill={url(g('s'))} />
      <text x="32" y="38.5" textAnchor="middle" fontFamily="Verdana, 'DejaVu Sans', sans-serif" fontWeight="700" fontSize="18" fill="#fff">?</text>
    </>
  ),

  trash: (g) => trashShape(g, false),
  trashFull: (g) => trashShape(g, true),

  // ---------------------------------------------------------------- file types
  fileText: (g) => page(g, '#8fa0b8', '#62748f', <>{lines(16, 24, 6, [30, 32, 26, 32, 22, 28], 5)}</>),
  fileImage: (g) =>
    page(
      g,
      '#6cc3ff',
      '#2f7fe0',
      <>
        <rect x="15" y="22" width="32" height="24" rx="2" fill={url(g('a'))} />
        <circle cx="38" cy="29" r="3.5" fill="#ffe27a" />
        <path d="M15 46l10-11 7 6 5-4 10 9z" fill="#2fae5a" />
      </>,
    ),
  filePayslip: (g) =>
    page(
      g,
      '#38c172',
      '#1d8a4f',
      <>
        <rect x="15" y="12" width="20" height="6" rx="1.5" fill={url(g('a'))} />
        {lines(16, 24, 4, [30, 26, 30, 24], 5)}
        <rect x="15" y="44" width="32" height="8" rx="1.5" fill="#e3f6ea" stroke="#9fd8b6" />
        <text x="45" y="50.5" textAnchor="end" fontFamily="Verdana, sans-serif" fontWeight="700" fontSize="6" fill="#1d8a4f">$ 640</text>
      </>,
    ),
  fileCert: (g) =>
    page(
      g,
      '#ffcf4a',
      '#e39a12',
      <>
        <rect x="15" y="12" width="32" height="3" rx="1.5" fill="#c9a35a" />
        {lines(18, 20, 3, [26, 20, 24], 5)}
        <circle cx="31" cy="44" r="7" fill={url(g('a'))} stroke="#b77a06" />
        <path d="M26 49l-2 9 5-3 2 4 1-9M36 49l2 9-5-3-2 4" fill="#e04848" />
      </>,
    ),
  fileGrid: (g) =>
    page(
      g,
      '#3fcf7f',
      '#1c9450',
      <>
        <rect x="15" y="20" width="32" height="30" rx="1.5" fill="#eaf8ef" stroke="#9fd8b6" />
        <rect x="15" y="20" width="32" height="6" fill={url(g('a'))} />
        {[0, 1, 2].map((r) => <rect key={r} x="15" y={32 + r * 6} width="32" height="0.8" fill="#9fd8b6" />)}
        <rect x="25.5" y="20" width="0.8" height="30" fill="#9fd8b6" /><rect x="36" y="20" width="0.8" height="30" fill="#9fd8b6" />
      </>,
    ),
  fileCode: (g) =>
    page(
      g,
      '#8f7cff',
      '#4b33d1',
      <>
        <rect x="15" y="20" width="32" height="30" rx="2" fill="#2a2440" />
        <path d="M23 29l-4 5 4 5M39 29l4 5-4 5" stroke="#b6a9ff" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M33 27l-4 15" stroke="#ffb547" strokeWidth="2.2" strokeLinecap="round" />
      </>,
    ),
  fileAudio: (g) =>
    page(
      g,
      '#ff8fc6',
      '#d6337f',
      <>
        <circle cx="31" cy="37" r="12" fill={url(g('a'))} />
        <path d="M28 31l8-2v10.5a2.8 2.8 0 1 1-1.6-2.5V32.3l-4.8 1.3v7.9a2.8 2.8 0 1 1-1.6-2.5z" fill="#fff" />
      </>,
    ),
  fileResume: (g) => ICONS.resume(g),
  fileGeneric: (g) => page(g, '#9aa5b5', '#6b778a', <>{lines(16, 26, 4, [30, 24, 28, 18], 6)}</>),

  // ---------------------------------------------------------------- control panel
  appearance: (g) => (
    <>
      <defs>
        {lin(g('f'), ['#444d5c', '#1b2029'])}
        {lin(g('scr'), ['#7fd0ff', '#6f5cff', '#ff6fb5'], 1, 1)}
      </defs>
      <rect x="5" y="9" width="54" height="36" rx="4" fill={url(g('f'))} />
      <rect x="8" y="12" width="48" height="30" rx="2" fill={url(g('scr'))} />
      <path d="M8 34c10-6 20-6 30-2s14 2 18-1v11H8z" fill="rgba(255,255,255,0.35)" />
      <path d="M24 45h16l2 7H22z" fill="#5d6778" /><rect x="16" y="52" width="32" height="4" rx="2" fill="#7d8798" />
    </>
  ),
  sound: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#ffb15a', '#ec6c12'])}
        {shine(g('s'), 0.5)}
      </defs>
      <path d="M8 24h10l14-12v40L18 40H8a3 3 0 0 1-3-3V27a3 3 0 0 1 3-3z" fill={url(g('b'))} stroke="rgba(120,50,0,0.55)" strokeLinejoin="round" />
      <path d="M8 25h10l14-12v13H5v-1z" fill={url(g('s'))} />
      <path d="M39 24c4 4 4 12 0 16M45 18c8 7 8 21 0 28M51 12c11 10 11 30 0 40" stroke="#3a8df0" strokeWidth="3.6" fill="none" strokeLinecap="round" />
    </>
  ),
  clock: (g) => (
    <>
      <defs>
        {rad(g('f'), ['#ffffff', '#e7ecf3', '#b9c3d1'], 0.4, 0.35, 0.8)}
        {lin(g('rim'), ['#6aa8ff', '#1f55c8'])}
      </defs>
      <circle cx="32" cy="32" r="26" fill={url(g('rim'))} />
      <circle cx="32" cy="32" r="21" fill={url(g('f'))} />
      {Array.from({ length: 12 }, (_, i) => <rect key={i} x="31.2" y="13" width="1.6" height={i % 3 ? 2.5 : 4.5} fill="#4b5567" transform={`rotate(${i * 30} 32 32)`} />)}
      <path d="M32 32V19" stroke="#2b3444" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 32l9 6" stroke="#2b3444" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M32 32l-6 12" stroke="#e53935" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="32" cy="32" r="2.2" fill="#e53935" />
    </>
  ),
  gamepad: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#7a86ff', '#3b3fd1'])}
        {shine(g('s'), 0.45)}
      </defs>
      <path d="M18 18h28c8 0 12 8 13 18 1 9-2 14-6 14-5 0-7-7-11-7H22c-4 0-6 7-11 7-4 0-7-5-6-14 1-10 5-18 13-18z" fill={url(g('b'))} stroke="rgba(20,20,110,0.6)" />
      <path d="M18 19h28c6 0 10 5 11.5 12C44 26 22 26 6.5 31 8 24 12 19 18 19z" fill={url(g('s'))} />
      <path d="M17 27v10M12 32h10" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="44" cy="29" r="2.8" fill="#ffd34d" /><circle cx="50" cy="34" r="2.8" fill="#ff6b6b" /><circle cx="38" cy="34" r="2.8" fill="#5be0a0" /><circle cx="44" cy="39" r="2.8" fill="#6cc4ff" />
    </>
  ),
  privacy: (g) => (
    <>
      <defs>
        {lin(g('sh'), ['#5b9dff', '#1e4fb8'])}
        {lin(g('lock'), ['#ffe18a', '#e0a419'])}
        {shine(g('s'), 0.5)}
      </defs>
      <path d="M32 5l22 8v16c0 14-9 24-22 30C19 53 10 43 10 29V13z" fill={url(g('sh'))} stroke="rgba(10,40,110,0.6)" strokeLinejoin="round" />
      <path d="M32 8l19 7v8c-12-3-26-3-38 3V15z" fill={url(g('s'))} />
      <path d="M25 30v-4a7 7 0 0 1 14 0v4" stroke="#e8eef8" strokeWidth="3.4" fill="none" />
      <rect x="22" y="30" width="20" height="15" rx="2.5" fill={url(g('lock'))} stroke="rgba(120,80,0,0.6)" />
      <circle cx="32" cy="36" r="2.2" fill="#8a5d00" /><rect x="31" y="37" width="2" height="5" rx="1" fill="#8a5d00" />
    </>
  ),
  performance: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#4a5466', '#1a1f28'])}
        {lin(g('arc'), ['#3ee88a', '#ffd23a', '#ff5a4e'], 1, 0)}
      </defs>
      <circle cx="32" cy="34" r="26" fill={url(g('b'))} stroke="rgba(0,0,0,0.6)" />
      <path d="M13 42a20 20 0 1 1 38 0" stroke={url(g('arc'))} strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M32 36l12-13" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="32" cy="36" r="4" fill="#e9edf3" />
      <rect x="24" y="47" width="16" height="5" rx="1.5" fill="#2c3442" />
    </>
  ),
  storage: (g) => (
    <>
      <defs>
        {lin(g('b'), ['#eef1f5', '#a7b0bd'])}
        {lin(g('top'), ['#ffffff', '#d5dbe3'])}
      </defs>
      <rect x="7" y="14" width="50" height="36" rx="4" fill={url(g('b'))} stroke="rgba(30,40,55,0.5)" />
      <rect x="7" y="14" width="50" height="8" rx="4" fill={url(g('top'))} />
      <rect x="12" y="30" width="40" height="2" rx="1" fill="rgba(0,0,0,0.15)" />
      <rect x="12" y="36" width="28" height="2" rx="1" fill="rgba(0,0,0,0.15)" />
      <circle cx="48" cy="42" r="2.6" fill="#36d27a" stroke="#178a47" />
    </>
  ),
  accessibility: (g) => (
    <>
      <defs>
        {rad(g('c'), ['#7fd8ff', '#2a8de0', '#1859b0'], 0.35, 0.3, 0.8)}
        {shine(g('s'), 0.55)}
      </defs>
      <circle cx="32" cy="32" r="26" fill={url(g('c'))} stroke="rgba(10,40,110,0.55)" />
      <ellipse cx="28" cy="19" rx="16" ry="8" fill={url(g('s'))} />
      <circle cx="32" cy="17" r="4" fill="#fff" />
      <path d="M17 24l15 3 15-3M32 27v10l-6 12M32 37l6 12" stroke="#fff" strokeWidth="3.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  info: (g) => (
    <>
      <defs>
        {rad(g('c'), ['#8ec5ff', '#2f7ff0', '#1550b8'], 0.35, 0.3, 0.8)}
        {shine(g('s'), 0.55)}
      </defs>
      <circle cx="32" cy="32" r="26" fill={url(g('c'))} stroke="rgba(10,40,110,0.55)" />
      <ellipse cx="28" cy="19" rx="16" ry="8" fill={url(g('s'))} />
      <circle cx="32" cy="19" r="3.6" fill="#fff" />
      <rect x="28.5" y="26" width="7" height="20" rx="2" fill="#fff" />
    </>
  ),
  network: (g) => (
    <>
      <defs>
        {rad(g('c'), ['#7ff0d0', '#14b088', '#0a7058'], 0.35, 0.3, 0.8)}
      </defs>
      <circle cx="32" cy="32" r="26" fill={url(g('c'))} stroke="rgba(0,80,60,0.55)" />
      <path d="M17 30a21 21 0 0 1 30 0M22 36a14 14 0 0 1 20 0M27 42a7 7 0 0 1 10 0" stroke="#fff" strokeWidth="3.6" fill="none" strokeLinecap="round" />
      <circle cx="32" cy="47" r="2.6" fill="#fff" />
    </>
  ),
  user: (g) => (
    <>
      <defs>
        {rad(g('c'), ['#ffd0a8', '#f29b5a', '#c46a26'], 0.35, 0.3, 0.8)}
        {lin(g('b'), ['#5aa2ff', '#2a63d4'])}
      </defs>
      <circle cx="32" cy="22" r="12" fill={url(g('c'))} stroke="rgba(120,60,10,0.5)" />
      <path d="M10 57c0-13 10-21 22-21s22 8 22 21z" fill={url(g('b'))} stroke="rgba(10,40,110,0.5)" />
    </>
  ),
  power: (g) => (
    <>
      <defs>{rad(g('c'), ['#ff9a8f', '#e53935', '#9e1b16'], 0.35, 0.3, 0.8)}</defs>
      <circle cx="32" cy="32" r="26" fill={url(g('c'))} stroke="rgba(110,10,10,0.55)" />
      <path d="M23 21a15 15 0 1 0 18 0M32 14v18" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" />
    </>
  ),
  /** Start button mark: an original W of three rising steps in a jewel. */
  start: (g) => (
    <>
      <defs>
        {lin(g('a'), ['#62e0ff', '#2f7cf6', '#5b3ef0'], 1, 1)}
        {shine(g('s'), 0.55)}
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="16" fill={url(g('a'))} />
      <path d="M4 20A16 16 0 0 1 20 4h24a16 16 0 0 1 16 16v4C42 18 22 18 4 26z" fill={url(g('s'))} />
      <path d="M13 22l6 22 7-14 6 14 6-14 7 14 6-22" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
};

function trashShape(g: G, full: boolean) {
  return (
    <>
      <defs>
        {lin(g('b'), ['#f1f4f8', '#a9b2c0'], 1, 0)}
        {lin(g('lid'), ['#ffffff', '#b9c1cd'])}
        {lin(g('paper'), ['#ffffff', '#dfe5ee'])}
      </defs>
      {full && (
        <>
          <path d="M18 14c2-6 8-7 11-3 3-5 10-4 11 2 5-2 9 2 7 6H18c-3-1-3-4 0-5z" fill={url(g('paper'))} stroke="rgba(40,55,80,0.35)" />
          <path d="M22 13l4 3M34 11l-2 4M42 15l-4 2" stroke="rgba(40,55,80,0.3)" />
        </>
      )}
      <path d="M13 19h38l-4 36a4 4 0 0 1-4 3.5H21a4 4 0 0 1-4-3.5z" fill={url(g('b'))} stroke="rgba(40,50,65,0.55)" />
      {[24, 32, 40].map((x) => <path key={x} d={`M${x} 25v26`} stroke="rgba(40,50,65,0.28)" strokeWidth="2.4" strokeLinecap="round" />)}
      <rect x="10" y="16" width="44" height="6" rx="2" fill={url(g('lid'))} stroke="rgba(40,50,65,0.5)" />
    </>
  );
}

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

/** One of the Windoes 12 icons. `size` is in pixels; the drop shadow scales with it. */
export function Glossy({ name, size = 48, className, style, title }: { name: IconName | string; size?: number; className?: string; style?: CSSProperties; title?: string }) {
  const raw = useId();
  const id = 'i' + raw.replace(/[^a-zA-Z0-9]/g, '');
  const draw = ICONS[name] ?? ICONS.fileGeneric;
  const sh = size >= 40 ? 'drop-shadow(0 2px 2.5px rgba(0,0,0,0.38))' : size >= 20 ? 'drop-shadow(0 1px 1.2px rgba(0,0,0,0.35))' : undefined;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} style={{ filter: sh, flexShrink: 0, ...style }} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {draw((n) => id + n)}
    </svg>
  );
}
